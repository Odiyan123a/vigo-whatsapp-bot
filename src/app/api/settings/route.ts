/* ===================================================================
   API — /api/settings
   Convenience settings endpoint for admin & public store settings
   GET  : Fetch store settings
   POST : Upsert settings dictionary
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from('store_settings').select('*');

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const dict: Record<string, string> = {};
    if (data) {
      for (const item of data) {
        dict[item.key] = item.value;
      }
    }

    return NextResponse.json({ success: true, data: dict, raw: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const settings = body.settings || body;
    const admin = createAdminClient();

    const updates = Object.entries(settings).map(([key, value]) => ({
      key,
      value: String(value),
      updated_at: new Date().toISOString(),
    }));

    if (updates.length > 0) {
      const { error } = await admin
        .from('store_settings')
        .upsert(updates, { onConflict: 'key' });

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, message: 'Settings updated successfully' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
