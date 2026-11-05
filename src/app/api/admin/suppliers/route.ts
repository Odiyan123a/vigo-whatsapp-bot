/* ===================================================================
   API — /api/admin/suppliers
   Full CRUD for suppliers (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { supplierCreateSchema, supplierUpdateSchema } from '@/lib/validators';
import type { ApiResponse, Supplier } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: List suppliers ────────────────────────────────────────────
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
      .from('suppliers')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Supplier[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/admin/suppliers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create supplier ──────────────────────────────────────────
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
    const validation = validateBody(supplierCreateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('suppliers')
      .insert(validation.data)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Supplier>,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/suppliers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update supplier ───────────────────────────────────────────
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
        { success: false, error: 'Supplier ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = validateBody(supplierUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('suppliers')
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

    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Supplier not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Supplier>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/admin/suppliers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete supplier ────────────────────────────────────────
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
        { success: false, error: 'Supplier ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('suppliers')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Supplier deleted' } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/admin/suppliers error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
