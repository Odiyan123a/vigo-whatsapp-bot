'use client';

/* ===================================================================
   AuthGuard — Protects admin pages by verifying Supabase session
   =================================================================== */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const checkAdminCookies = () => {
    return document.cookie.split(';').some((c) => {
      const trimmed = c.trim();
      return (
        trimmed.startsWith('admin_demo_session=true') ||
        trimmed.startsWith('admin_session_token=true')
      );
    });
  };

  useEffect(() => {
    // 1. Check if master admin session cookie exists
    if (checkAdminCookies()) {
      setLoading(false);
      return;
    }

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (checkAdminCookies()) {
          setLoading(false);
        } else {
          router.replace('/admin/login');
        }
      } else {
        setLoading(false);
      }
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session && !checkAdminCookies()) {
          router.replace('/admin/login');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [router, supabase.auth]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-vigo-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
          <p className="text-sm text-vigo-gray-500">Verifying session…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
