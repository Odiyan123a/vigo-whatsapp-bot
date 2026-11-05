/* ===================================================================
   API — /api/orders
   GET   : List orders (admin only)
   POST  : Create order
   PATCH : Update order status (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { orderCreateSchema, orderStatusUpdateSchema } from '@/lib/validators';
import { generateUpiUri, generateUpiQrUrl } from '@/lib/upi';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import type { ApiResponse, Order } from '@/types';

// ─── GET: List orders (admin only) ──────────────────────────────────
export async function GET(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { searchParams } = request.nextUrl;
    const status = searchParams.get('status');

    let query = admin
      .from('orders')
      .select('*, customer:customers(*), order_items(*, product:products(*)), shipment:shipments(*)')
      .order('created_at', { ascending: false });

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Order[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create order ─────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const admin = createAdminClient();

    const body = await request.json();
    const validation = validateBody(orderCreateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const {
      customer_id,
      items,
      payment_method,
      notes,
      delivery_address,
      delivery_city,
      delivery_state,
      delivery_pincode,
    } = validation.data;

    // 1. Fetch product prices from DB — NEVER trust client prices
    const productIds = items.map((item) => item.product_id);
    const { data: products, error: productsError } = await admin
      .from('products')
      .select('id, price, stock_qty, name')
      .in('id', productIds);

    if (productsError || !products) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch product prices' } satisfies ApiResponse,
        { status: 500 }
      );
    }

    // Verify all products exist
    const productMap = new Map(products.map((p) => [p.id, p]));
    for (const item of items) {
      const product = productMap.get(item.product_id);
      if (!product) {
        return NextResponse.json(
          { success: false, error: `Product ${item.product_id} not found` } satisfies ApiResponse,
          { status: 400 }
        );
      }
      if (product.stock_qty < item.qty) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient stock for "${product.name}". Available: ${product.stock_qty}`,
          } satisfies ApiResponse,
          { status: 400 }
        );
      }
    }

    // 2. Calculate subtotal from actual prices
    let subtotal = 0;
    const orderItems = items.map((item) => {
      const product = productMap.get(item.product_id)!;
      const unitPrice = product.price;
      const totalPrice = unitPrice * item.qty;
      subtotal += totalPrice;
      return {
        product_id: item.product_id,
        product_name: product.name,
        product_price: unitPrice,
        quantity: item.qty,
        total: totalPrice,
      };
    });

    // 3. Get shipping fee & COD fee from store_settings
    const { data: shippingSettings } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'shipping_fee')
      .single();

    const { data: freeShippingSettings } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'free_shipping_threshold')
      .single();

    const { data: codSettings } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', 'cod_fee')
      .single();

    const isCod = (payment_method || '').toLowerCase() === 'cod';
    const shippingFeeBase = shippingSettings?.value ? parseFloat(shippingSettings.value) : 40;
    const freeShippingThreshold = freeShippingSettings?.value ? parseFloat(freeShippingSettings.value) : 999;
    const codFeeBase = isCod ? (codSettings?.value ? parseFloat(codSettings.value) : 49) : 0;

    // 4. Apply free shipping threshold & COD fee
    const shippingFee = subtotal >= freeShippingThreshold ? 0 : shippingFeeBase;
    const total = subtotal + shippingFee + codFeeBase;

    // 5. Fetch customer details if delivery address fields are not explicitly provided
    const { data: customer } = await admin
      .from('customers')
      .select('name, phone, address, city, state, pincode')
      .eq('id', customer_id)
      .single();

    const { data: order, error: orderError } = await admin
      .from('orders')
      .insert({
        customer_id,
        status: 'pending',
        subtotal,
        shipping_fee: shippingFee,
        total,
        payment_method,
        payment_status: 'pending',
        delivery_address: delivery_address || customer?.address || 'Address pending',
        delivery_city: delivery_city || customer?.city || 'City pending',
        delivery_state: delivery_state || customer?.state || 'State pending',
        delivery_pincode: delivery_pincode || customer?.pincode || '000000',
        notes: notes || null,
      })
      .select()
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { success: false, error: orderError?.message || 'Failed to create order' } satisfies ApiResponse,
        { status: 500 }
      );
    }

    // 6. Insert order items
    const itemsToInsert = orderItems.map((item) => ({
      ...item,
      order_id: order.id,
    }));

    const { error: itemsError } = await admin
      .from('order_items')
      .insert(itemsToInsert);

    if (itemsError) {
      // Rollback order
      await admin.from('orders').delete().eq('id', order.id);
      return NextResponse.json(
        { success: false, error: itemsError.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    // 7. Decrement stock_qty for each item
    for (const item of items) {
      const product = productMap.get(item.product_id)!;
      await admin
        .from('products')
        .update({ stock_qty: product.stock_qty - item.qty })
        .eq('id', item.product_id);
    }

    // 8. If UPI payment, generate UPI URI and QR code
    let upiDetails = null;
    if (payment_method === 'upi') {
      const { data: upiIdSetting } = await admin
        .from('store_settings')
        .select('value')
        .eq('key', 'upi_id')
        .single();

      const { data: upiNameSetting } = await admin
        .from('store_settings')
        .select('value')
        .eq('key', 'upi_name')
        .single();

      const upiId = upiIdSetting?.value || process.env.MERCHANT_UPI_ID || 'vigostore@upi';
      const payeeName = upiNameSetting?.value || process.env.MERCHANT_UPI_NAME || 'VIGO STORE';

      const upiUri = generateUpiUri({
        upiId,
        payeeName,
        amount: total,
        orderId: order.id,
      });

      const upiQrUrl = generateUpiQrUrl(upiUri);

      // Create initial pending payment record
      await admin.from('payments').insert({
        order_id: order.id,
        amount: total,
        status: 'pending',
        payment_method: 'upi',
        upi_id: upiId,
      });

      upiDetails = {
        upi_id: upiId,
        payee_name: payeeName,
        upi_uri: upiUri,
        upi_qr_url: upiQrUrl,
      };
    } else if (payment_method === 'cod') {
      // Record pending COD payment
      await admin.from('payments').insert({
        order_id: order.id,
        amount: total,
        status: 'pending',
        payment_method: 'cod',
      });
    }

    // Send instant WhatsApp notification to admin!
    const adminPhone = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '***REMOVED_PHONE_NUMBER***';
    const { data: customerInfo } = await admin
      .from('customers')
      .select('name, phone, address, city, pincode')
      .eq('id', customer_id)
      .single();

    const alertMessage = `🚨 *NEW VIGO STORE ORDER!*
📦 Order ID: #${order.id.slice(0, 8)}
💰 Amount: ₹${total} (${payment_method.toUpperCase()})
👤 Customer: ${customerInfo?.name || 'Customer'} (${customerInfo?.phone || ''})
📍 Address: ${customerInfo?.address || ''}, ${customerInfo?.city || ''} - ${customerInfo?.pincode || ''}
🛍️ Items: ${itemsToInsert.map((i: any) => `${i.product_name} x${i.quantity}`).join(', ')}

👉 Meesho Hub: https://vigostore-admin.vercel.app/admin/meesho`;

    sendWhatsAppMessage(adminPhone, alertMessage).catch((err) =>
      console.warn('Failed to send admin WhatsApp order alert:', err)
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          ...order,
          upi: upiDetails,
          order_items: itemsToInsert,
        },
      } satisfies ApiResponse,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PATCH: Update order status (admin only) ────────────────────────
export async function PATCH(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Order ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = validateBody(orderStatusUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('orders')
      .update({ status: validation.data.status })
      .eq('id', id)
      .select('*, customer:customers(*)')
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Order>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete multiple orders or clear all orders ─────────────
export async function DELETE(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    let ids: string[] = [];
    let clearAll = false;

    try {
      const body = await request.json();
      if (body?.all === true) clearAll = true;
      if (Array.isArray(body?.ids)) ids = body.ids;
    } catch {
      // JSON body may be empty if called via query params
    }

    const { searchParams } = new URL(request.url);
    if (searchParams.get('all') === 'true') clearAll = true;

    if (clearAll) {
      // Clear all orders and dependent records
      await admin.from('shipments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await admin.from('payments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await admin.from('order_items').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      const { error } = await admin.from('orders').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message } satisfies ApiResponse,
          { status: 500 }
        );
      }

      return NextResponse.json(
        { success: true, message: 'All orders have been cleared successfully' } satisfies ApiResponse,
        { status: 200 }
      );
    }

    if (ids.length > 0) {
      // Bulk delete specified orders
      await admin.from('shipments').delete().in('order_id', ids);
      await admin.from('payments').delete().in('order_id', ids);
      await admin.from('order_items').delete().in('order_id', ids);
      const { error } = await admin.from('orders').delete().in('id', ids);

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message } satisfies ApiResponse,
          { status: 500 }
        );
      }

      return NextResponse.json(
        { success: true, message: `Successfully deleted ${ids.length} order(s)` } satisfies ApiResponse,
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Please specify "ids" array or "all: true" to delete orders.' } satisfies ApiResponse,
      { status: 400 }
    );
  } catch (error) {
    console.error('DELETE /api/orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
