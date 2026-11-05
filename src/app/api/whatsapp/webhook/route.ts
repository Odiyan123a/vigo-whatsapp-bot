/* ===================================================================
   API — /api/whatsapp/webhook
   GET  : Webhook verification (Meta sends hub.verify_token)
   POST : Incoming message handler
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendWhatsAppMessage, verifyWhatsAppWebhook } from '@/lib/whatsapp';
import { callLLM, formatProductContext } from '@/lib/ai';
import type { ChatMessage, WhatsAppWebhookBody } from '@/types';

// ─── GET: Webhook verification ──────────────────────────────────────
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

// ─── POST: Incoming message handler ─────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    // 1. Verify webhook signature (only enforce if real app secret is configured)
    const rawBody = await request.text();
    const signature = request.headers.get('x-hub-signature-256') || '';
    const appSecret = process.env.WHATSAPP_APP_SECRET;

    if (signature && appSecret && appSecret !== 'meta_app_secret') {
      if (!verifyWhatsAppWebhook(rawBody, signature)) {
        console.warn('Webhook signature verification failed');
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const body = JSON.parse(rawBody) as WhatsAppWebhookBody;

    // 2. Extract message from WhatsApp webhook body
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    if (!message || message.type !== 'text' || !message.text?.body) {
      // Not a text message, acknowledge and return
      return NextResponse.json({ status: 'ok' }, { status: 200 });
    }

    const customerPhone = message.from;
    const customerName = value.contacts?.[0]?.profile?.name || 'Customer';
    const messageText = message.text.body;

    const admin = createAdminClient();

    // 3. Get or create customer by phone
    const { data: existingCustomer } = await admin
      .from('customers')
      .select('*')
      .eq('phone', customerPhone)
      .maybeSingle();

    let customerId: string | null = null;

    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      const { data: newCustomer, error: createError } = await admin
        .from('customers')
        .insert({
          name: customerName,
          phone: customerPhone,
          whatsapp_chat_id: customerPhone,
        })
        .select()
        .single();

      if (createError || !newCustomer) {
        console.warn('Customer insert issue, continuing AI chat:', createError);
      } else {
        customerId = newCustomer.id;
      }
    }

    // 4. Build conversation context — fetch recent orders for context
    let recentOrders = null;
    if (customerId) {
      const { data } = await admin
        .from('orders')
        .select('id, status, total, created_at')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
        .limit(5);
      recentOrders = data;
    }

    const contextMessages: ChatMessage[] = [];

    if (recentOrders && recentOrders.length > 0) {
      const ordersContext = recentOrders
        .map((o) => `Order #${o.id.slice(0, 8)} — Status: ${o.status}, Total: ₹${o.total}`)
        .join('\n');
      contextMessages.push({
        role: 'system',
        content: `Customer "${customerName}" (phone: ${customerPhone}) has these recent orders:\n${ordersContext}`,
      });
    } else {
      contextMessages.push({
        role: 'system',
        content: `Customer "${customerName}" (phone: ${customerPhone}) is a new customer with no previous orders.`,
      });
    }

    contextMessages.push({ role: 'user', content: messageText });

    // 5. Call VIGO AI
    let aiResponse = await callLLM(contextMessages);
    let responseText = aiResponse.content;

    // 6. Execute any tool calls
    if (aiResponse.tool_calls && aiResponse.tool_calls.length > 0) {
      for (const toolCall of aiResponse.tool_calls) {
        const funcName = toolCall.function.name;
        const args = JSON.parse(toolCall.function.arguments);
        let toolResult = '';

        switch (funcName) {
          case 'search_products': {
            const { data: products } = await admin
              .from('products')
              .select('*, category:categories(*)')
              .eq('is_active', true)
              .or(`name.ilike.%${args.query}%,description.ilike.%${args.query}%`)
              .limit(10);
            toolResult = formatProductContext(products || []);
            break;
          }

          case 'get_product': {
            const { data: product } = await admin
              .from('products')
              .select('*, category:categories(*)')
              .eq('id', args.product_id)
              .single();
            toolResult = product
              ? formatProductContext([product])
              : 'Product not found.';
            break;
          }

          case 'check_stock': {
            const { data: product } = await admin
              .from('products')
              .select('name, stock_qty, is_active')
              .eq('id', args.product_id)
              .single();
            if (product) {
              toolResult = product.stock_qty > 0
                ? `"${product.name}" is in stock (${product.stock_qty} available).`
                : `"${product.name}" is currently out of stock.`;
            } else {
              toolResult = 'Product not found.';
            }
            break;
          }

          case 'get_shipping_fee': {
            const { data: setting } = await admin
              .from('store_settings')
              .select('value')
              .eq('key', 'shipping_fee')
              .single();
            const fee = setting ? setting.value : '0';
            toolResult = `Current shipping fee: ₹${fee}`;
            break;
          }

          case 'get_order_status': {
            const { data: order } = await admin
              .from('orders')
              .select('id, status, total, payment_status, created_at')
              .eq('id', args.order_id)
              .single();
            if (order) {
              toolResult = `Order #${order.id.slice(0, 8)} — Status: ${order.status}, Payment: ${order.payment_status}, Total: ₹${order.total}`;
            } else {
              toolResult = 'Order not found.';
            }
            break;
          }

          case 'create_order': {
            // Upsert customer with full details
            const { data: orderCustomer } = await admin
              .from('customers')
              .upsert(
                {
                  name: args.customer_name,
                  phone: args.customer_phone,
                  address: args.address,
                  city: args.city,
                  state: args.state,
                  pincode: args.pincode,
                  whatsapp_chat_id: args.customer_phone,
                },
                { onConflict: 'phone' }
              )
              .select()
              .single();

            if (!orderCustomer) {
              toolResult = 'Failed to create/update customer.';
              break;
            }

            // Create the order via our own API logic
            const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://vigostore-admin.vercel.app';
            const orderResponse = await fetch(
              `${baseUrl}/api/orders`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  customer_id: orderCustomer.id,
                  items: args.items,
                  payment_method: args.payment_method || 'cod',
                }),
              }
            );
            const orderResult = await orderResponse.json();
            if (orderResult.success) {
              const upi = orderResult.data.upi;
              if (upi) {
                toolResult = `Order placed successfully! Order ID: #${orderResult.data.id.slice(0, 8)}. Total: ₹${orderResult.data.total}.\n\n💳 Pay via UPI:\nUPI ID: ${upi.upi_id}\nPay Link: ${upi.upi_uri}\n\n👉 After paying, reply here with your 12-digit UPI Reference (UTR) number to verify and dispatch your order.`;
              } else {
                toolResult = `Order confirmed! Order ID: #${orderResult.data.id.slice(0, 8)}. Total: ₹${orderResult.data.total}. Payment method: Cash on Delivery (COD). We will prepare your order for shipping!`;
              }
            } else {
              toolResult = `Order failed: ${orderResult.error}`;
            }
            break;
          }

          case 'calculate_total': {
            const productIds = args.items.map((i: { product_id: string }) => i.product_id);
            const { data: products } = await admin
              .from('products')
              .select('id, price, name')
              .in('id', productIds);

            if (!products) {
              toolResult = 'Could not calculate total — products not found.';
              break;
            }

            const priceMap = new Map(products.map((p) => [p.id, p]));
            let subtotal = 0;
            const lines: string[] = [];

            for (const item of args.items as Array<{ product_id: string; qty: number }>) {
              const prod = priceMap.get(item.product_id);
              if (prod) {
                const lineTotal = prod.price * item.qty;
                subtotal += lineTotal;
                lines.push(`${prod.name} x${item.qty} = ₹${lineTotal}`);
              }
            }

            const { data: shippingSetting } = await admin
              .from('store_settings')
              .select('value')
              .eq('key', 'shipping_fee')
              .single();

            const { data: thresholdSetting } = await admin
              .from('store_settings')
              .select('value')
              .eq('key', 'free_shipping_threshold')
              .single();

            const shippingFee = shippingSetting?.value ? parseFloat(shippingSetting.value) : 49;
            const threshold = thresholdSetting?.value ? parseFloat(thresholdSetting.value) : 999;
            const actualShipping = subtotal >= threshold ? 0 : shippingFee;

            toolResult = `${lines.join('\n')}\nSubtotal: ₹${subtotal}\nShipping: ₹${actualShipping}${actualShipping === 0 ? ' (Free!)' : ''}\nTotal: ₹${subtotal + actualShipping}`;
            break;
          }

          default:
            toolResult = `Unknown tool: ${funcName}`;
        }

        // Feed tool result back to LLM for a natural response
        contextMessages.push({ role: 'assistant', content: aiResponse.content || '' });
        contextMessages.push({ role: 'function', content: toolResult, name: funcName });

        aiResponse = await callLLM(contextMessages);
        responseText = aiResponse.content;
      }
    }

    // 7. Send response back via WhatsApp
    if (responseText) {
      await sendWhatsAppMessage(customerPhone, responseText);
    }

    // 8. Return 200
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    // Always return 200 to prevent Meta from retrying
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  }
}
