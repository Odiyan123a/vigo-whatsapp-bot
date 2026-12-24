import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const cleanPath = pathname.replace(/\/$/, "");
  const isAdminLogin = cleanPath === "/admin/login";
  const isAdminRoute = cleanPath.startsWith("/admin");

  const hasDemoSession =
    request.cookies.get('admin_demo_session')?.value === 'true' ||
    request.cookies.get('admin_session_token')?.value === 'true';

  if (isAdminLogin) {
    if (hasDemoSession) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }
    return response;
  }

  if (isAdminRoute && !hasDemoSession) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
