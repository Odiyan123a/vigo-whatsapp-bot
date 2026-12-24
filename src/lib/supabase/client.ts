/* ===================================================================
   Offline Mode — Browser Client (Disconnected from Supabase API)
   =================================================================== */

import { createOfflineClient } from '@/lib/supabase/offline-stub';

export function createClient() {
  return createOfflineClient();
}
