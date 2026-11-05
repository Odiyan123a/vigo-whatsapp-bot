/* ===================================================================
   Admin Dashboard — Overview page with real-time stats & recent orders
   =================================================================== */

import { createAdminClient } from '@/lib/supabase/admin';
import { formatPrice } from '@/lib/utils';
import type { Order, DashboardStats } from '@/types';
import StatsCard from '@/components/admin/StatsCard';
import {
  ShoppingCart,
  IndianRupee,
  Clock,
  Users,
  Package,
  TrendingUp,
  CalendarDays,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import LiveDashboardRefresher from '@/components/admin/LiveDashboardRefresher';

export const dynamic = 'force-dynamic';

async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = createAdminClient();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayISO = todayStart.toISOString();

  const [
    ordersRes,
    customersRes,
    productsRes,
    pendingRes,
    todayOrdersRes,
    recentOrdersRes,
  ] = await Promise.all([
    supabase.from('orders').select('total', { count: 'exact' }),
    supabase.from('customers').select('id', { count: 'exact' }),
    supabase.from('products').select('id', { count: 'exact' }),
    supabase
      .from('orders')
      .select('id', { count: 'exact' })
      .eq('status', 'pending'),
    supabase
      .from('orders')
      .select('total')
      .gte('created_at', todayISO),
    supabase
      .from('orders')
      .select('*, customer:customers(*)')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const total_revenue =
    ordersRes.data?.reduce((sum, o) => sum + (o.total || 0), 0) ?? 0;
  const revenue_today =
    todayOrdersRes.data?.reduce((sum, o) => sum + (o.total || 0), 0) ?? 0;

  return {
    total_orders: ordersRes.count ?? 0,
    total_revenue,
    pending_orders: pendingRes.count ?? 0,
    total_customers: customersRes.count ?? 0,
    total_products: productsRes.count ?? 0,
    recent_orders: (recentOrdersRes.data as Order[]) ?? [],
    revenue_today,
    orders_today: todayOrdersRes.data?.length ?? 0,
  };
}

const statusColors: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 border border-amber-200/60',
  confirmed: 'bg-blue-50 text-blue-700 border border-blue-200/60',
  processing: 'bg-indigo-50 text-indigo-700 border border-indigo-200/60',
  shipped: 'bg-purple-50 text-purple-700 border border-purple-200/60',
  delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
  cancelled: 'bg-rose-50 text-rose-700 border border-rose-200/60',
  returned: 'bg-gray-100 text-gray-700 border border-gray-200',
};

const paymentStatusColors: Record<string, string> = {
  paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
  pending: 'bg-amber-50 text-amber-700 border border-amber-200/60',
  failed: 'bg-rose-50 text-rose-700 border border-rose-200/60',
  refunded: 'bg-gray-100 text-gray-700 border border-gray-200',
};

export default async function AdminDashboardPage() {
  const stats = await getDashboardStats();

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-gray-950 sm:text-3xl">
            Store Dashboard
          </h1>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            Live overview of sales, orders, catalog items, and customer activity.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gray-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-black transition"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </Link>
          <LiveDashboardRefresher />
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          icon={IndianRupee}
          label="Total Revenue"
          value={formatPrice(stats.total_revenue)}
        />
        <StatsCard
          icon={ShoppingCart}
          label="Total Orders"
          value={stats.total_orders.toLocaleString('en-IN')}
        />
        <StatsCard
          icon={Clock}
          label="Pending Orders"
          value={stats.pending_orders.toLocaleString('en-IN')}
        />
        <StatsCard
          icon={Users}
          label="Total Customers"
          value={stats.total_customers.toLocaleString('en-IN')}
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard
          icon={CalendarDays}
          label="Orders Today"
          value={stats.orders_today.toLocaleString('en-IN')}
        />
        <StatsCard
          icon={TrendingUp}
          label="Revenue Today"
          value={formatPrice(stats.revenue_today)}
        />
        <StatsCard
          icon={Package}
          label="Active Products"
          value={stats.total_products.toLocaleString('en-IN')}
        />
      </div>

      {/* Recent Orders Section */}
      <div className="rounded-2xl border border-gray-200/80 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-gray-950">
              Recent Orders
            </h2>
            <p className="text-xs text-gray-400">
              Latest incoming customer orders from WhatsApp & online checkout
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-black transition"
          >
            <span>View All</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-xs">
            <thead className="bg-gray-50/70 text-gray-500 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-6 py-3 text-left">Order ID</th>
                <th className="px-6 py-3 text-left">Customer</th>
                <th className="px-6 py-3 text-left">Total Amount</th>
                <th className="px-6 py-3 text-left">Payment</th>
                <th className="px-6 py-3 text-left">Fulfillment</th>
                <th className="px-6 py-3 text-left">Date</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.recent_orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-xs text-gray-400"
                  >
                    No orders recorded yet. As orders arrive from WhatsApp, they appear here instantly.
                  </td>
                </tr>
              ) : (
                stats.recent_orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono font-bold text-gray-900">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-medium text-gray-800">
                      {order.customer?.name ?? 'Guest Customer'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-bold text-gray-950">
                      {formatPrice(order.total)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          paymentStatusColors[order.payment_status] ?? 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {order.payment_status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                          statusColors[order.status] ?? 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-gray-500">
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:border-gray-900 hover:text-black transition shadow-2xs"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
