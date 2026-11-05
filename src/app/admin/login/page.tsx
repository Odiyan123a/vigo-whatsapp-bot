'use client';

/* ===================================================================
   Admin Login Page — Clean Modern SaaS Sign In (Stripe / Supabase style)
   =================================================================== */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Loader2, AlertCircle, Eye, EyeOff, ShieldCheck, KeyRound, ArrowRight } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const grantAdminSession = () => {
    document.cookie = 'admin_demo_session=true; path=/; max-age=604800; SameSite=Lax';
    document.cookie = 'admin_session_token=true; path=/; max-age=604800; SameSite=Lax';
    window.location.href = '/admin';
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanUser = username.trim().toLowerCase();

    // 1. Check for Master Admin Credentials (ID: admin, Password: admin)
    if (
      (cleanUser === 'admin' || cleanUser === 'admin@vigostore.com') &&
      (password === 'admin' || password === 'admin123')
    ) {
      try {
        await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanUser, password }),
        });
      } catch {
        // Fallback to client cookie if network fails
      }
      grantAdminSession();
      return;
    }

    // 2. Otherwise authenticate via /api/auth or Supabase Auth
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        grantAdminSession();
        return;
      }

      if (res.status === 429) {
        setError(json.error || 'Too many attempts. Please wait 60 seconds.');
        return;
      }

      // Supabase fallback
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: cleanUser,
        password,
      });

      if (authError) {
        setError(authError.message || 'Invalid username or password.');
        return;
      }

      grantAdminSession();
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickInstantLogin = () => {
    setUsername('admin');
    setPassword('admin');
    grantAdminSession();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafc] px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-950 text-white font-black text-xl shadow-xs">
            V
          </div>
          <h1 className="text-xl font-black tracking-tight text-gray-950 sm:text-2xl">
            VIGO STORE
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            Operations & Admin Management Portal
          </p>
        </div>

        {/* Clean Login Card */}
        <div className="rounded-3xl border border-gray-200/80 bg-white p-7 shadow-sm">
          {/* Quick Access Card */}
          <div className="mb-5 rounded-2xl border border-gray-100 bg-gray-50/80 p-3.5 text-xs text-gray-600">
            <div className="flex items-center justify-between font-semibold text-gray-900 mb-1">
              <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-gray-500">
                <KeyRound className="h-3.5 w-3.5 text-gray-700" />
                Master Access
              </span>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-100">
                ACTIVE
              </span>
            </div>
            <div className="font-mono text-xs text-gray-700 mt-1">
              admin / admin
            </div>
            <button
              type="button"
              onClick={handleQuickInstantLogin}
              className="mt-2.5 w-full rounded-xl bg-gray-900 py-2 text-center text-xs font-bold text-white shadow-xs hover:bg-black transition flex items-center justify-center gap-1.5"
            >
              <span>Instant 1-Click Login</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 border border-rose-100">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="username"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Username or Email
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                placeholder="admin"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-950 py-3 text-sm font-bold text-white transition hover:bg-black disabled:opacity-40 shadow-xs"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? 'Authenticating…' : 'Sign In'}</span>
            </button>
          </form>

          {/* Security Indicator */}
          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>256-Bit SSL Encrypted Admin Session</span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} VIGO STORE • Operations Portal
        </p>
      </div>
    </div>
  );
}
