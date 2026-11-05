/* ===================================================================
   API — /api/admin/whatsapp/handover
   GET  : List phone numbers where AI auto-reply is disabled (Manual Mode)
   POST : Toggle AI auto-reply ON/OFF for a specific customer phone number
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const SETTING_KEY = 'ai_disabled_phones';

export async function GET() {
  try {
    const admin = createAdminClient();

    // 1. Fetch disabled phone numbers list from store_settings
    const { data: setting } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', SETTING_KEY)
      .single();

    let disabledPhones: string[] = [];
    if (setting?.value) {
      try {
        disabledPhones = JSON.parse(setting.value);
        if (!Array.isArray(disabledPhones)) disabledPhones = [];
      } catch {
        disabledPhones = setting.value.split(',').map((p: string) => p.trim()).filter(Boolean);
      }
    }

    // 2. Fetch recent customers for context
    const { data: customers } = await admin
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    return NextResponse.json({
      success: true,
      data: {
        disabled_phones: disabledPhones,
        customers: customers || [],
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin/whatsapp/handover error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = createAdminClient();
    const body = await request.json();
    const { phone, ai_disabled, global_pause } = body;

    // 1. Fetch current list
    const { data: setting } = await admin
      .from('store_settings')
      .select('value')
      .eq('key', SETTING_KEY)
      .single();

    let disabledPhones: string[] = [];
    if (setting?.value) {
      try {
        disabledPhones = JSON.parse(setting.value);
        if (!Array.isArray(disabledPhones)) disabledPhones = [];
      } catch {
        disabledPhones = setting.value.split(',').map((p: string) => p.trim()).filter(Boolean);
      }
    }

    // Handle single phone number toggle
    if (phone) {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      if (cleanPhone) {
        if (ai_disabled === true) {
          if (!disabledPhones.includes(cleanPhone)) {
            disabledPhones.push(cleanPhone);
          }
        } else {
          disabledPhones = disabledPhones.filter((p) => p !== cleanPhone);
        }
      }
    }

    // Save updated list to store_settings
    if (setting) {
      await admin
        .from('store_settings')
        .update({ value: JSON.stringify(disabledPhones) })
        .eq('key', SETTING_KEY);
    } else {
      await admin.from('store_settings').insert({
        key: SETTING_KEY,
        value: JSON.stringify(disabledPhones),
      });
    }

    // Also support global bot pause setting
    if (global_pause !== undefined) {
      const { data: globalSet } = await admin
        .from('store_settings')
        .select('value')
        .eq('key', 'whatsapp_bot_global_pause')
        .single();

      if (globalSet) {
        await admin
          .from('store_settings')
          .update({ value: String(global_pause) })
          .eq('key', 'whatsapp_bot_global_pause');
      } else {
        await admin.from('store_settings').insert({
          key: 'whatsapp_bot_global_pause',
          value: String(global_pause),
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        disabled_phones: disabledPhones,
        message: phone
          ? `AI auto-reply ${ai_disabled ? 'DISABLED (Manual Mode)' : 'ENABLED'} for ${phone}`
          : 'Settings updated successfully',
      },
    });
  } catch (error: any) {
    console.error('POST /api/admin/whatsapp/handover error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
