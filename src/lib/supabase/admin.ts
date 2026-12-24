/* ===================================================================
   Offline Mode — Admin Client (Disconnected from Supabase API)
   =================================================================== */

import { createOfflineClient } from '@/lib/supabase/offline-stub';

export function createAdminClient() {
  return createOfflineClient();
}
