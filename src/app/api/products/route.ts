/* ===================================================================
   API — /api/products
   GET    : List products or get by id (public: active only, admin: all)
   POST   : Create product (admin only)
   PUT    : Update product (admin only)
   DELETE : Delete product (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { productCreateSchema, productUpdateSchema } from '@/lib/validators';
import { slugify } from '@/lib/utils';
import type { ApiResponse, Product } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: List products ──────────────────────────────────────────────
export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { searchParams } = request.nextUrl;

    const id = searchParams.get('id');
    if (id) {
      const { data: product, error } = await supabase
        .from('products')
        .select('*, category:categories(*)')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message } satisfies ApiResponse,
          { status: 500 }
        );
      }
      if (!product) {
        return NextResponse.json(
          { success: false, error: 'Product not found' } satisfies ApiResponse,
          { status: 404 }
        );
      }
      return NextResponse.json(
        { success: true, data: product } satisfies ApiResponse<Product>,
        { status: 200 }
      );
    }

    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const activeParam = searchParams.get('active');

    let query = supabase
      .from('products')
      .select('*, category:categories(*)');

    if (activeParam === 'false') {
      // no filter
    } else {
      query = query.eq('is_active', true);
    }

    if (category) {
      // Join filter by category slug
      query = query.eq('category.slug', category);
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    // If filtering by category slug, remove products where the join returned null
    let products = data as Product[];
    if (category) {
      products = products.filter((p) => p.category !== null);
    }

    return NextResponse.json(
      { success: true, data: products } satisfies ApiResponse<Product[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/products error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── POST: Create product (admin only) ──────────────────────────────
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
    const validation = validateBody(productCreateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const slug = slugify(validation.data.name);

    const { data, error } = await admin
      .from('products')
      .insert({ ...validation.data, slug })
      .select('*, category:categories(*)')
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Product>,
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/products error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update product (admin only) ───────────────────────────────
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
        { success: false, error: 'Product ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = validateBody(productUpdateSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // Re-generate slug if name is being updated
    const updateData = { ...validation.data } as Record<string, unknown>;
    if (validation.data.name) {
      updateData.slug = slugify(validation.data.name);
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('products')
      .update(updateData)
      .eq('id', id)
      .select('*, category:categories(*)')
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Product not found' } satisfies ApiResponse,
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<Product>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/products error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Delete product (admin only) ────────────────────────────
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
        { success: false, error: 'Product ID required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('products')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Product deleted' } satisfies ApiResponse,
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/products error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
