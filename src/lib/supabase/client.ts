/* ===================================================================
   Supabase — Browser Client (for client components)
   Uses the public anon key — all queries go through RLS.
   =================================================================== */

import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
