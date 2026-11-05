/* ===================================================================
   Admin Authentication Helper
   Supports both Demo Session Cookie and Supabase Auth
   =================================================================== */

import { NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface AdminAuthResult {
  authorized: boolean;
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export async function checkAdminAuth(request: NextRequest): Promise<AdminAuthResult> {
  // 1. Check for Master Admin session cookies
  const isMasterAdmin =
    request.cookies.get('admin_demo_session')?.value === 'true' ||
    request.cookies.get('admin_session_token')?.value === 'true';

  if (isMasterAdmin) {
    return {
      authorized: true,
      user: {
        id: 'master-admin',
        email: 'admin@vigostore.com',
        role: 'admin',
      },
    };
  }

  // 2. Check for Supabase Auth user session
  try {
    const supabase = createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      return {
        authorized: true,
        user: {
          id: user.id,
          email: user.email || 'admin@vigostore.com',
          role: 'admin',
        },
      };
    }
  } catch {
    // Ignore errors in reading session
  }

  return { authorized: false };
}
