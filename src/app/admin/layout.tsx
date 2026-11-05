/* ===================================================================
   Admin Layout — Clean SaaS Canvas with Left Sidebar
   =================================================================== */

import { cookies } from 'next/headers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import Sidebar from '@/components/admin/Sidebar';
import AICopilotDrawer from '@/components/admin/AICopilotDrawer';

export const metadata = {
  title: 'Admin Dashboard — VIGO STORE',
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = cookies();
  const hasDemoSession = cookieStore.get('admin_demo_session')?.value === 'true';

  let session = null;
  try {
    const supabase = createServerSupabaseClient();
    const { data } = await supabase.auth.getSession();
    session = data?.session;
  } catch {
    // If Supabase not connected yet or login page
  }

  // If unauthenticated and not demo, render children without sidebar
  if (!session && !hasDemoSession) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#fafafc] text-gray-900">
      <Sidebar />
      {/* Main content — offset for sidebar */}
      <main className="min-h-screen pt-14 lg:pl-64 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
      {/* Global AI Store Commander Drawer */}
      <AICopilotDrawer />
    </div>
  );
}
