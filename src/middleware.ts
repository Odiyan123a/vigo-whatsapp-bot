import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Create a response that we can modify
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Create Supabase client using request/response cookies
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
          // Set cookies on the request (for downstream server components)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // Re-create the response so downstream gets updated cookies
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          // Set cookies on the response (for the browser)
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Normalize pathname to check routes
  const cleanPath = pathname.replace(/\/$/, "");
  const isAdminLogin = cleanPath === "/admin/login";
  const isAdminRoute = cleanPath.startsWith("/admin");

  // Check if Master Admin session cookie exists
  const hasDemoSession =
    request.cookies.get('admin_demo_session')?.value === 'true' ||
    request.cookies.get('admin_session_token')?.value === 'true';

  // Apply enterprise security headers on every response
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // If user is on /admin/login
  if (isAdminLogin) {
    if (hasDemoSession) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }

    let session = null;
    try {
      const { data } = await supabase.auth.getSession();
      session = data?.session;
    } catch {
      // Ignore network errors if Supabase credentials are demo/placeholders
    }

    if (session) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }
    return response;
  }

  // Check session for all other /admin routes
  if (isAdminRoute) {
    if (hasDemoSession) {
      return response;
    }

    let session = null;
    try {
      const { data } = await supabase.auth.getSession();
      session = data?.session;
    } catch {
      // Ignore
    }

    if (!session) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  // Keep Render WhatsApp Bot warm in the background
  try {
    fetch('https://vigo-whatsapp-bot.onrender.com/status', {
      headers: { 'User-Agent': 'Vigo-Edge-KeepAlive' },
      cache: 'no-store',
    }).catch(() => {});
  } catch {}

  // Allow all other routes (public storefront)
  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
