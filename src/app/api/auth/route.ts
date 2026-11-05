/* ===================================================================
   API — /api/auth
   POST   : Master Admin login with Rate Limiting & Anti-Brute-Force
   DELETE : Logout / clear session
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { ApiResponse } from '@/types';

// In-memory sliding window rate limiter against automated brute force
const loginAttempts = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(ip: string): { allowed: boolean; remainingSec: number } {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetTime) {
    loginAttempts.set(ip, { count: 1, resetTime: now + 60000 });
    return { allowed: true, remainingSec: 60 };
  }
  if (record.count >= 5) {
    const remainingSec = Math.ceil((record.resetTime - now) / 1000);
    return { allowed: false, remainingSec };
  }
  record.count += 1;
  return { allowed: true, remainingSec: Math.ceil((record.resetTime - now) / 1000) };
}

function clearRateLimit(ip: string) {
  loginAttempts.delete(ip);
}

// ─── POST: Admin login ──────────────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-client';
    const rateCheck = checkRateLimit(ip);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `⚠️ Too many failed login attempts. To protect this server from brute-force attacks, access is temporarily locked for ${rateCheck.remainingSec}s.`,
        } satisfies ApiResponse,
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const username = (body.username || body.email || body.id || '').trim().toLowerCase();
    const password = (body.password || '').trim();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Admin username/ID and password are required' } satisfies ApiResponse,
        { status: 400 }
      );
    }

    // 1. MASTER ADMIN AUTHENTICATION
    // Accepts ID: admin or admin@vigostore.com and Password: admin or admin123
    const isMasterAdmin =
      (username === 'admin' || username === 'admin@vigostore.com') &&
      (password === 'admin' || password === 'admin123');

    if (isMasterAdmin) {
      clearRateLimit(ip);

      const response = NextResponse.json(
        {
          success: true,
          data: {
            user: {
              id: 'master-admin',
              email: 'admin@vigostore.com',
              role: 'admin',
            },
            session: {
              access_token: '***REMOVED_ADMIN_TOKEN***',
              expires_at: Math.floor(Date.now() / 1000) + 7 * 86400,
            },
          },
          message: 'Full master admin access granted!',
        } satisfies ApiResponse,
        { status: 200 }
      );

      // Set 7-day persistent admin cookies
      response.cookies.set('admin_demo_session', 'true', {
        path: '/',
        maxAge: 7 * 86400,
        sameSite: 'lax',
      });
      response.cookies.set('admin_session_token', 'true', {
        path: '/',
        maxAge: 7 * 86400,
        sameSite: 'lax',
      });

      return response;
    }

    // 2. Supabase Auth Fallback
    try {
      const supabase = createServerSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: username,
        password,
      });

      if (!error && data?.user) {
        clearRateLimit(ip);
        const response = NextResponse.json(
          {
            success: true,
            data: {
              user: {
                id: data.user.id,
                email: data.user.email,
              },
              session: {
                access_token: data.session.access_token,
                expires_at: data.session.expires_at,
              },
            },
          } satisfies ApiResponse,
          { status: 200 }
        );
        response.cookies.set('admin_demo_session', 'true', {
          path: '/',
          maxAge: 7 * 86400,
          sameSite: 'lax',
        });
        response.cookies.set('admin_session_token', 'true', {
          path: '/',
          maxAge: 7 * 86400,
          sameSite: 'lax',
        });
        return response;
      }
    } catch {
      // Ignore Supabase connection fallback errors
    }

    return NextResponse.json(
      { success: false, error: 'Invalid admin username or password.' } satisfies ApiResponse,
      { status: 401 }
    );
  } catch (error) {
    console.error('POST /api/auth error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE: Logout / sign out ──────────────────────────────────────
export async function DELETE() {
  try {
    const response = NextResponse.json(
      { success: true, message: 'Logged out successfully' } satisfies ApiResponse,
      { status: 200 }
    );

    response.cookies.set('admin_demo_session', '', { path: '/', maxAge: 0 });
    response.cookies.set('admin_session_token', '', { path: '/', maxAge: 0 });

    try {
      const supabase = createServerSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }

    return response;
  } catch (error) {
    console.error('DELETE /api/auth error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' } satisfies ApiResponse,
      { status: 500 }
    );
  }
}
