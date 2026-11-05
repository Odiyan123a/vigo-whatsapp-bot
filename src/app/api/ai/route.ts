/* ===================================================================
   API — /api/ai
   POST : Direct AI chat endpoint (testing / future web chat)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { callLLM, formatProductContext } from '@/lib/ai';
import type { ApiResponse, ChatMessage } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, customer_phone } = body as {
      messages?: ChatMessage[];
      customer_phone?: string;
    };

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'messages array is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Build context if customer phone is provided
    const contextMessages: ChatMessage[] = [];

    if (customer_phone) {
      const { data: customer } = (await admin
        .from('customers')
        .select('*')
        .eq('phone', customer_phone)
        .single()) as { data: any };

      if (customer) {
        const { data: recentOrders } = await admin
          .from('orders')
          .select('id, status, total, created_at')
          .eq('customer_id', customer.id)
          .order('created_at', { ascending: false })
          .limit(5);

        const ordersContext = recentOrders && recentOrders.length > 0
          ? recentOrders
              .map((o) => `Order #${o.id.slice(0, 8)} — ${o.status}, ₹${o.total}`)
              .join('\n')
          : 'No previous orders.';

        contextMessages.push({
          role: 'system',
          content: `Customer: ${customer.name} (${customer.phone})\nRecent orders:\n${ordersContext}`,
        });
      }
    }

    contextMessages.push(...messages);

    // Call LLM
    let aiResponse = await callLLM(contextMessages);

    // Handle tool calls by querying Supabase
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
              .select('name, stock_qty')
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
            toolResult = `Current shipping fee: ₹${setting?.value || '0'}`;
            break;
          }

          case 'get_order_status': {
            const { data: order } = await admin
              .from('orders')
              .select('id, status, total, payment_status')
              .eq('id', args.order_id)
              .single();
            if (order) {
              toolResult = `Order #${order.id.slice(0, 8)} — Status: ${order.status}, Payment: ${order.payment_status}, Total: ₹${order.total}`;
            } else {
              toolResult = 'Order not found.';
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
              toolResult = 'Could not calculate — products not found.';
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

            const shippingFee = shippingSetting?.value ? parseFloat(shippingSetting.value) : 20;
            const threshold = thresholdSetting?.value ? parseFloat(thresholdSetting.value) : 999;
            const actualShipping = subtotal >= threshold ? 0 : shippingFee;

            toolResult = `${lines.join('\n')}\nSubtotal: ₹${subtotal}\nShipping: ₹${actualShipping}\nTotal: ₹${subtotal + actualShipping}`;
            break;
          }

          default:
            toolResult = `Unknown tool: ${funcName}`;
        }

        // Feed tool result back to LLM
        contextMessages.push({ role: 'assistant', content: aiResponse.content || '' });
        contextMessages.push({ role: 'function', content: toolResult, name: funcName });

        aiResponse = await callLLM(contextMessages);
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          content: aiResponse.content,
          tool_calls: aiResponse.tool_calls,
        },
      } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/ai error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
