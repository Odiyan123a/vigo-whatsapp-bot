/* ===================================================================
   API — /api/payments/create
   POST : Generate dynamic UPI deep-link and QR code for an order
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateUpiUri, generateUpiQrUrl } from '@/lib/upi';
import type { ApiResponse } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { order_id } = body as { order_id?: string };

    if (!order_id) {
      return NextResponse.json(
        { success: false, error: 'order_id is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Fetch order
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, total, payment_status, payment_method')
      .eq('id', order_id)
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    if (order.payment_status === 'paid') {
      return NextResponse.json(
        { success: false, error: 'Order is already marked as paid' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // Get UPI Settings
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
      amount: order.total,
      orderId: order.id,
    });

    const upiQrUrl = generateUpiQrUrl(upiUri);

    return NextResponse.json(
      {
        success: true,
        data: {
          order_id: order.id,
          amount: order.total,
          upi_id: upiId,
          payee_name: payeeName,
          upi_uri: upiUri,
          upi_qr_url: upiQrUrl,
        },
      } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/payments/create error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
