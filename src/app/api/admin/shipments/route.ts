/* ===================================================================
   API — /api/admin/shipments
   Full CRUD for shipments (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { shipmentCreateSchema, shipmentUpdateSchema } from '@/lib/validators';
import type { ApiResponse, Shipment } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: List shipments ────────────────────────────────────────────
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
    const orderId = searchParams.get('order_id');
    const status = searchParams.get('status');

    let query = admin
      .from('shipments')
      .select('*')
      .order('created_at', { ascending: false });

    if (orderId) {
      query = query.eq('order_id', orderId);
    }

    if (status) {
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
      { success: true, data } satisfies ApiResponse<Shipment[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/admin/shipments error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create shipment ──────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const body = await request.json();
    const validation = validateBody(shipmentCreateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // Verify order exists
    const { data: order } = await admin
      .from('orders')
      .select('id, total, status, customer:customers(name, phone)')
      .eq('id', validation.data.order_id)
      .maybeSingle();

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    // Check if shipment already exists for this order
    const { data: existingShipment } = await admin
      .from('shipments')
      .select('id')
      .eq('order_id', validation.data.order_id)
      .maybeSingle();

    let shipmentData;
    let shipmentError;

    if (existingShipment) {
      const { data, error } = await admin
        .from('shipments')
        .update({
          ...validation.data,
          shipped_at: validation.data.status === 'in_transit' || validation.data.status === 'picked_up' ? new Date().toISOString() : undefined,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingShipment.id)
        .select()
        .single();
      shipmentData = data;
      shipmentError = error;
    } else {
      const { data, error } = await admin
        .from('shipments')
        .insert(validation.data)
        .select()
        .single();
      shipmentData = data;
      shipmentError = error;
    }

    if (shipmentError) {
      return NextResponse.json(
        { success: false, error: shipmentError.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    // Also update order status to shipped if tracking number provided
    if (validation.data.tracking_number) {
      await admin
        .from('orders')
        .update({ status: 'shipped' })
        .eq('id', validation.data.order_id);
    }

    return NextResponse.json(
      { success: true, data: shipmentData } satisfies ApiResponse<Shipment>,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/shipments error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update shipment ───────────────────────────────────────────
export async function PUT(request: NextRequest) {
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
        { success: false, error: 'Shipment ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = validateBody(shipmentUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // Auto-set timestamps based on status
    const updateData: Record<string, unknown> = { ...validation.data };
    if (validation.data.status === 'picked_up' || validation.data.status === 'in_transit') {
      updateData.shipped_at = new Date().toISOString();
    }
    if (validation.data.status === 'delivered') {
      updateData.delivered_at = new Date().toISOString();
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('shipments')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Shipment not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Shipment>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/admin/shipments error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete shipment ────────────────────────────────────────
export async function DELETE(request: NextRequest) {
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
        { success: false, error: 'Shipment ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('shipments')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Shipment deleted' } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/admin/shipments error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
