/* ===================================================================
   API — /api/lnkbio/sync
   POST : Sync products directly to Lnk.Bio profile
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { publishProductToLnkBio } from '@/lib/lnkbio';
import type { ApiResponse, Product } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { product_id } = body as { product_id?: string };

    const supabase = createAdminClient();

    if (product_id) {
      const { data: product, error } = await supabase
        .from('products')
        .select('*, category:categories(*)')
        .eq('id', product_id)
        .single();

      if (error || !product) {
        return NextResponse.json(
          { success: false, error: 'Product not found' } satisfies ApiResponse,
          { status: 404 }
        );
      }

      const result = await publishProductToLnkBio(product as Product);
      return NextResponse.json({ success: result.status, data: result });
    }

    // Sync all active products
    const { data: products, error } = await supabase
      .from('products')
      .select('*, category:categories(*)')
      .eq('is_active', true);

    if (error || !products) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch products' } satisfies ApiResponse,
        { status: 500 }
      );
    }

    const results = [];
    for (const p of products) {
      try {
        const res = await publishProductToLnkBio(p as Product);
        results.push({ id: p.id, name: p.name, success: res.status });
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        results.push({ id: p.id, name: p.name, success: false, error: errorMsg });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synced ${results.filter((r) => r.success).length} products to Lnk.Bio`,
      data: results,
    });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: errorMsg } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
