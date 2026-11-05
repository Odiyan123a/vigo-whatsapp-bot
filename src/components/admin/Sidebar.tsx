'use client';

/* ===================================================================
   Sidebar — Modern, Clean High-End Admin Navigation (Stripe / Linear style)
   =================================================================== */

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  LayoutDashboard,
  MessageSquare,
  Package,
  ShoppingCart,
  Users,
  CreditCard,
  Truck,
  MapPin,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Grid3X3,
  Building2,
  Bot,
  Store,
} from 'lucide-react';

const navItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/categories', label: 'Categories', icon: Grid3X3 },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/payments', label: 'Payments (UPI & COD)', icon: CreditCard },
  { href: '/admin/whatsapp', label: 'WhatsApp Bot', icon: MessageSquare },
  { href: '/admin/copilot', label: 'AI Store Commander', icon: Bot },
  { href: '/admin/meesho', label: 'Meesho Dropship', icon: Truck },
  { href: '/admin/shipments', label: 'Shipments', icon: MapPin },
  { href: '/admin/suppliers', label: 'Suppliers', icon: Building2 },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    document.cookie = 'admin_demo_session=; path=/; max-age=0';
    document.cookie = 'admin_session_token=; path=/; max-age=0';
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch {
      // Ignore
    }
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }
    window.location.href = '/admin/login';
  };

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className="flex h-16 items-center gap-3 border-b border-gray-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-950 text-white font-black text-sm shadow-xs">
          V
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-extrabold tracking-tight text-gray-950 text-sm">
              VIGO STORE
            </span>
            <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600 tracking-wider">
              ADMIN
            </span>
          </div>
          <div className="text-[10px] text-gray-400 font-medium truncate">
            Store & Orders Management
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <ul className="space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? 'bg-gray-950 text-white shadow-xs'
                      : 'text-gray-600 hover:bg-gray-100/80 hover:text-gray-950'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-white' : 'text-gray-400'
                    }`}
                  />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Live WhatsApp Bot Status Strip */}
        <div className="pt-4">
          <div className="rounded-2xl border border-gray-200/70 bg-gray-50/70 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                WhatsApp Bot
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live 24/7
              </span>
            </div>
            <div className="mt-1 font-mono text-xs text-gray-800 font-semibold">
              +91 ***REMOVED_PHONE_NUMBER***
            </div>
          </div>
        </div>
      </nav>

      {/* Footer / Sign Out */}
      <div className="border-t border-gray-100 p-3 space-y-1">
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
        >
          <LogOut className="h-4 w-4 text-gray-400" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-gray-200/80 bg-white/95 backdrop-blur-md px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-950 text-white font-bold text-xs">
            V
          </div>
          <span className="font-bold text-sm text-gray-950">VIGO ADMIN</span>
        </div>
        <button
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-gray-200/80 bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}
    </>
  );
}
