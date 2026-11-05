/* ===================================================================
   API — /api/orders/[id]
   GET : Get single order with items, customer, payments, shipment
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ApiResponse, Order } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const { id } = params;
    const admin = createAdminClient();

    const { data: order, error } = await admin
      .from('orders')
      .select(`
        *,
        customer:customers(*),
        order_items(*, product:products(*)),
        payments(*),
        shipment:shipments(*)
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data: order } satisfies ApiResponse<Order>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/orders/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const { id } = params;
    const body = await request.json();
    const admin = createAdminClient();

    const { data, error } = await admin
      .from('orders')
      .update(body)
      .eq('id', id)
      .select('*, customer:customers(*)')
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Order>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/orders/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete a single order ──────────────────────────────────
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const { id } = params;
    const admin = createAdminClient();

    // 1. Delete dependent child records explicitly
    await admin.from('shipments').delete().eq('order_id', id);
    await admin.from('payments').delete().eq('order_id', id);
    await admin.from('order_items').delete().eq('order_id', id);

    // 2. Delete parent order record
    const { error } = await admin.from('orders').delete().eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Order deleted successfully' } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/orders/[id] error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
