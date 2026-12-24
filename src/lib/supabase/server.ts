/* ===================================================================
   Offline Mode — Server Client (Disconnected from Supabase API)
   =================================================================== */

import { createOfflineClient } from '@/lib/supabase/offline-stub';

export function createServerSupabaseClient() {
  return createOfflineClient();
}
