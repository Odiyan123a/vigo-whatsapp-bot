/* ===================================================================
   API — /api/categories
   GET    : List categories (public: active only, admin: all)
   POST   : Create category (admin only)
   PUT    : Update category (admin only)
   DELETE : Delete category (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { categoryCreateSchema, categoryUpdateSchema } from '@/lib/validators';
import { slugify } from '@/lib/utils';
import type { ApiResponse, Category } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: List categories ───────────────────────────────────────────
export async function GET(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    const admin = createAdminClient();

    let query = admin
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });

    if (!auth.authorized) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Category[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create category (admin only) ─────────────────────────────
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
    const validation = validateBody(categoryCreateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const slug = slugify(validation.data.name);

    const { data, error } = await admin
      .from('categories')
      .insert({
        ...validation.data,
        slug,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Category>,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update category (admin only) ──────────────────────────────
export async function PUT(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id, ...updateData } = body as { id: string } & Partial<Category>;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Category ID is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const validation = validateBody(categoryUpdateSchema, updateData);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const updates: Record<string, unknown> = { ...validation.data };

    if (validation.data.name) {
      updates.slug = slugify(validation.data.name);
    }

    const { data, error } = await admin
      .from('categories')
      .update(updates)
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
      { success: true, data } satisfies ApiResponse<Category>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete category (admin only) ───────────────────────────
export async function DELETE(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' } satisfies ApiResponse,
        { status: 401 }
      );
    }

    const { searchParams } = request.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Category ID is required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Check if category has associated products
    const { count } = await admin
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('category_id', id);

    if (count && count > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete: category has ${count} product(s). Reassign them first.`,
        } satisfies ApiResponse,
        { status: 409 }
      );
    }

    const { error } = await admin
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Category deleted successfully' } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/categories error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
