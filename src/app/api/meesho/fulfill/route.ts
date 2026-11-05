/* ===================================================================
   API — /api/meesho/fulfill
   POST : Mark order as placed/fulfilled on Meesho, record supplier ID & tracking
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import type { ApiResponse } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const body = await request.json();
    const { order_id, meesho_order_id, carrier, tracking_number, base_cost, notify_customer } = body as {
      order_id: string;
      meesho_order_id?: string;
      carrier?: string;
      tracking_number?: string;
      base_cost?: number;
      notify_customer?: boolean;
    };

    if (!order_id) {
      return NextResponse.json(
        { success: false, error: 'order_id is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Fetch order with customer details
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, total, status, customer_id, customer:customers(name, phone)')
      .eq('id', order_id)
      .maybeSingle();

    if (orderError || !order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    const marginProfit = base_cost ? Math.max(0, order.total - base_cost) : null;

    // Update order with Meesho fulfillment metadata
    await admin
      .from('orders')
      .update({
        status: tracking_number ? 'shipped' : 'processing',
        meesho_order_id: meesho_order_id || null,
        meesho_status: tracking_number ? 'shipped' : 'placed',
        margin_profit: marginProfit,
      })
      .eq('id', order_id);

    // If tracking number was provided, upsert shipment
    if (tracking_number || carrier) {
      const { data: existingShipment } = await admin
        .from('shipments')
        .select('id')
        .eq('order_id', order_id)
        .maybeSingle();

      if (existingShipment) {
        await admin
          .from('shipments')
          .update({
            carrier: carrier || 'Delhivery (Meesho)',
            tracking_number: tracking_number || null,
            status: 'in_transit',
            shipped_at: new Date().toISOString(),
          })
          .eq('id', existingShipment.id);
      } else {
        await admin.from('shipments').insert({
          order_id,
          carrier: carrier || 'Delhivery (Meesho)',
          tracking_number: tracking_number || null,
          status: 'in_transit',
          shipped_at: new Date().toISOString(),
        });
      }
    }

    // Auto-send WhatsApp tracking update to customer!
    const customerPhone = (order.customer as any)?.phone;
    const customerName = (order.customer as any)?.name || 'Valued Customer';

    if (customerPhone && tracking_number && notify_customer !== false) {
      const trackingMsg = `📦 *GREAT NEWS! YOUR VIGO STORE ORDER HAS BEEN DISPATCHED!* 🚚

Hello ${customerName}, your order *#${order.id.slice(0, 8)}* is on its way to you!

🚚 *Courier:* ${carrier || 'Delhivery (Meesho Express)'}
🔖 *Tracking ID:* *${tracking_number}*
📍 *Estimated Delivery:* 2 - 4 business days

Thank you for shopping with VIGO STORE! If you have any questions, simply reply to this message. 😊✨`;

      sendWhatsAppMessage(customerPhone, trackingMsg).catch(err =>
        console.warn('Failed to send WhatsApp tracking message:', err)
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Order successfully synced with Meesho fulfillment',
        data: {
          order_id,
          meesho_order_id,
          tracking_number,
          margin_profit: marginProfit,
          status: tracking_number ? 'shipped' : 'processing',
        },
      } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/meesho/fulfill error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
