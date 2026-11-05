/* ===================================================================
   API — /api/payments/webhook
   POST : Bank / Payment Partner Webhook for automatic UPI credit notification
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const admin = createAdminClient();

    // Support standard webhook payload with UTR
    const utr = body?.utr || body?.transaction_id || body?.rrn;
    const amount = body?.amount ? parseFloat(body.amount) : null;

    if (utr) {
      // Find matching payment with this UTR
      const { data: payment } = await admin
        .from('payments')
        .select('id, order_id, amount')
        .eq('utr_number', utr)
        .eq('status', 'pending')
        .single();

      if (payment) {
        await admin
          .from('payments')
          .update({
            status: 'paid',
            verified_at: new Date().toISOString(),
          })
          .eq('id', payment.id);

        await admin
          .from('orders')
          .update({
            payment_status: 'paid',
            status: 'confirmed',
          })
          .eq('id', payment.order_id);
      }
    }

    return NextResponse.json({ status: 'ok', received: true }, { status: 200 });
  } catch (error) {
    console.error('UPI webhook error:', error);
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  }
}
