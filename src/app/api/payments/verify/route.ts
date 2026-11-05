/* ===================================================================
   API — /api/payments/verify
   POST : Admin verifies UPI payment or marks COD as collected
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { upiVerifySchema, validateBody } from '@/lib/validators';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import type { ApiResponse } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate admin user
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const body = await request.json();
    const validation = validateBody(upiVerifySchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const { payment_id, status } = validation.data;
    const admin = createAdminClient();

    // 2. Fetch payment record with order & customer
    const { data: payment, error: paymentError } = await admin
      .from('payments')
      .select('*, order:orders(*, customer:customers(name, phone))')
      .eq('id', payment_id)
      .maybeSingle();

    if (paymentError || !payment) {
      return NextResponse.json(
        { success: false, error: 'Payment record not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    // 3. Update payment status
    const verifiedAt = status === 'paid' ? new Date().toISOString() : null;
    await admin
      .from('payments')
      .update({
        status,
        verified_at: verifiedAt,
      })
      .eq('id', payment_id);

    // 4. Update order payment status and order fulfillment status
    if (status === 'paid') {
      await admin
        .from('orders')
        .update({
          payment_status: 'paid',
          status: 'confirmed',
        })
        .eq('id', payment.order_id);

      // Send WhatsApp confirmation to customer!
      const customer = (payment.order as any)?.customer;
      if (customer?.phone) {
        const msg = `✅ *PAYMENT CONFIRMED!* 🎉

Hello ${customer.name || 'Customer'}, your UPI payment of *₹${payment.amount}* for Order *#${payment.order_id.slice(0, 8)}* has been successfully verified!

📦 Your order is now *CONFIRMED* and being prepped for dispatch. We will send you the courier tracking ID as soon as it ships!

Thank you for choosing VIGO STORE! 🛍️`;
        sendWhatsAppMessage(customer.phone, msg).catch(console.warn);
      }
    } else if (status === 'failed') {
      await admin
        .from('orders')
        .update({
          payment_status: 'failed',
        })
        .eq('id', payment.order_id);
    }

    return NextResponse.json(
      {
        success: true,
        message: `Payment marked as ${status}`,
        data: {
          payment_id,
          status,
          verified_at: verifiedAt,
        },
      } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/payments/verify error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
