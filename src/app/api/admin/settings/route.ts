/* ===================================================================
   API — /api/admin/settings
   GET : Get all store settings
   PUT : Update settings (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateBody } from '@/lib/validators';
import { storeSettingSchema } from '@/lib/validators';
import type { ApiResponse, StoreSetting } from '@/types';

export const dynamic = 'force-dynamic';

// ─── GET: Get all store settings ────────────────────────────────────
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
      .from('store_settings')
      .select('*')
      .order('key', { ascending: true });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message } satisfies ApiResponse,
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data } satisfies ApiResponse<StoreSetting[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/admin/settings error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── PUT: Update settings (admin only) ──────────────────────────────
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

    // Support both single setting and array of settings
    const settings = Array.isArray(body) ? body : [body];
    const results: StoreSetting[] = [];
    const errors: string[] = [];

    for (const setting of settings) {
      const validation = validateBody(storeSettingSchema, setting);
      if (!validation.success) {
        errors.push(`${setting.key || 'unknown'}: ${validation.error}`);
        continue;
      }

      // Upsert key/value pairs
      const { data, error } = await admin
        .from('store_settings')
        .upsert(
          {
            key: validation.data.key,
            value: validation.data.value,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
        .select()
        .single();

      if (error) {
        errors.push(`${validation.data.key}: ${error.message}`);
      } else if (data) {
        results.push(data as StoreSetting);
      }
    }

    if (errors.length > 0 && results.length === 0) {
      return NextResponse.json(
        { success: false, error: errors.join('; ') } satisfies ApiResponse,
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: results,
        ...(errors.length > 0 ? { error: `Partial errors: ${errors.join('; ')}` } : {}),
      } satisfies ApiResponse<StoreSetting[]>,
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/admin/settings error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
