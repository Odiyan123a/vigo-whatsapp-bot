/* ===================================================================
   API — /api/customers
   GET  : List customers (admin only)
   POST : Create/upsert customer by phone
   PUT  : Update customer (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { customerCreateSchema, customerUpdateSchema } from '@/lib/validators';
import type { ApiResponse, Customer } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: List customers (admin only) ───────────────────────────────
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
    const { data, error } = await admin
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Customer[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/customers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create/upsert customer ───────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const admin = createAdminClient();
    const body = await request.json();
    const validation = validateBody(customerCreateSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const { name, phone, email, address, city, state, pincode, whatsapp_chat_id } =
      validation.data;

    const { data, error } = await admin
      .from('customers')
      .upsert(
        {
          name,
          phone,
          email: email || null,
          address: address || null,
          city: city || null,
          state: state || null,
          pincode: pincode || null,
          whatsapp_chat_id: whatsapp_chat_id || phone,
        },
        { onConflict: 'phone' }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Customer>,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/customers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update customer (admin only) ──────────────────────────────
export async function PUT(request: NextRequest) {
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
    const { id, ...updateData } = body as { id: string } & Partial<Customer>;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Customer ID is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const validation = validateBody(customerUpdateSchema, updateData);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const { data, error } = await admin
      .from('customers')
      .update(validation.data)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Customer>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/customers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
