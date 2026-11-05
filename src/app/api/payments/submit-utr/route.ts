/* ===================================================================
   API — /api/payments/submit-utr
   POST : Customer or WhatsApp submits the 12-digit UPI UTR reference
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { upiSubmitSchema, validateBody } from '@/lib/validators';
import type { ApiResponse } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = validateBody(upiSubmitSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const { order_id, utr_number, upi_id } = validation.data;
    const admin = createAdminClient();

    // Verify order exists
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, total, payment_status')
      .eq('id', order_id)
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    // Check if duplicate UTR was already submitted for another order
    const { data: existingPayment } = await admin
      .from('payments')
      .select('id, order_id')
      .eq('utr_number', utr_number)
      .neq('order_id', order_id)
      .maybeSingle();

    if (existingPayment) {
      return NextResponse.json(
        {
          success: false,
          error: 'This UPI UTR reference has already been submitted for another order.',
        } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // Upsert payment record for this order
    const { data: paymentRecord } = await admin
      .from('payments')
      .select('id')
      .eq('order_id', order_id)
      .maybeSingle();

    if (paymentRecord) {
      await admin
        .from('payments')
        .update({
          utr_number,
          upi_id: upi_id || null,
          status: 'pending',
        })
        .eq('id', paymentRecord.id);
    } else {
      const { error: insErr } = await admin.from('payments').insert({
        order_id,
        amount: order.total,
        status: 'pending',
        payment_method: 'upi',
        utr_number,
        upi_id: upi_id || null,
      });
      if (insErr) {
        console.error('Failed to insert payment record:', insErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'UPI UTR submitted successfully. Awaiting merchant verification.',
        data: {
          order_id,
          utr_number,
          status: 'pending_verification',
        },
      } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/payments/submit-utr error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
