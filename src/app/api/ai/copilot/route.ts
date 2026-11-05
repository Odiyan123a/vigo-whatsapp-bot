/* ===================================================================
   API — /api/ai/copilot
   POST : Run Master AI Commander with tools (admin only)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { runCommanderAgent } from '@/lib/ai-commander';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { messages, apiKey: clientApiKey, provider: clientProvider, model: clientModel } = body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ success: false, error: 'Messages array is required.' }, { status: 400 });
    }

    // Check if store has persistent custom AI config in store_settings
    let persistentKey = '';
    let persistentProvider = '';
    let persistentModel = '';

    try {
      const admin = createAdminClient();
      const { data: settings } = await admin
        .from('store_settings')
        .select('key, value')
        .in('key', ['admin_ai_api_key', 'admin_ai_provider', 'admin_ai_model']);

      if (settings) {
        for (const s of settings) {
          if (s.key === 'admin_ai_api_key') persistentKey = s.value;
          if (s.key === 'admin_ai_provider') persistentProvider = s.value;
          if (s.key === 'admin_ai_model') persistentModel = s.value;
        }
      }
    } catch {
      // Ignore
    }

    let modelToUse = clientModel || persistentModel;
    if (modelToUse === 'meta/llama-3.3-70b-instruct' || modelToUse === 'meta/llama-3-70b-instruct') {
      modelToUse = 'nvidia/llama-3.1-nemotron-70b-instruct';
    }

    const config = {
      apiKey: clientApiKey || persistentKey,
      provider: (clientProvider || persistentProvider || 'groq') as 'nvidia' | 'groq' | 'custom',
      model: modelToUse,
    };

    const response = await runCommanderAgent(messages, config);

    return NextResponse.json({
      success: true,
      data: response,
    });
  } catch (err: any) {
    console.error('POST /api/ai/copilot error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Internal AI Commander error.',
      },
      { status: 500 }
    );
  }
}
