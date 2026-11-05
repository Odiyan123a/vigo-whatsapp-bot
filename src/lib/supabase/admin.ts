/* ===================================================================
   Supabase — Admin Client (service-role, bypasses RLS)
   ONLY use in server-side API routes. NEVER import in client code.
   =================================================================== */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let adminClient: SupabaseClient<any, 'public', any> | null = null;

export function createAdminClient() {
  if (adminClient) return adminClient;

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  }

  adminClient = createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  return adminClient;
}
