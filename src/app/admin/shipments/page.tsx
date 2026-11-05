'use client';

/* ===================================================================
   Admin — Shipments Tracking & Logistics Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Truck, MapPin, Search, Loader2, AlertCircle } from 'lucide-react';
import DataTable, { type Column } from '@/components/admin/DataTable';
import { createClient } from '@/lib/supabase/client';
import type { Shipment, ShipmentStatus } from '@/types';

const SHIPMENT_STATUSES: ShipmentStatus[] = [
  'pending',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'returned',
];

export default function AdminShipmentsPage() {
  const supabase = createClient();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchShipments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const url = statusFilter !== 'all' ? `/api/admin/shipments?status=${statusFilter}` : '/api/admin/shipments';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load shipments');
      setShipments(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load shipments');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  const handleUpdateStatus = async (id: string, newStatus: ShipmentStatus) => {
    try {
      const res = await fetch(`/api/admin/shipments?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update status');

      setShipments((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: newStatus } : s))
      );
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  };

  const filtered = shipments.filter((s) => {
    const q = search.toLowerCase().trim();
    return (
      s.order_id.toLowerCase().includes(q) ||
      (s.carrier && s.carrier.toLowerCase().includes(q)) ||
      (s.tracking_number && s.tracking_number.toLowerCase().includes(q))
    );
  });

  const columns: Column<Shipment>[] = [
    {
      key: 'order_id',
      label: 'Order ID',
      render: (s) => (
        <Link
          href={`/admin/orders/${s.order_id}`}
          className="font-mono text-xs font-semibold text-vigo-blue hover:underline"
        >
          #{s.order_id.slice(0, 8)}
        </Link>
      ),
    },
    {
      key: 'carrier',
      label: 'Carrier Partner',
      render: (s) => (
        <span className="font-semibold text-vigo-gray-900">
          {s.carrier || 'Not assigned'}
        </span>
      ),
    },
    {
      key: 'tracking_number',
      label: 'AWB / Tracking Number',
      render: (s) => (
        <span className="font-mono text-xs text-vigo-gray-700 font-medium">
          {s.tracking_number || 'Pending'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (s) => (
        <select
          value={s.status}
          onChange={(e) => handleUpdateStatus(s.id, e.target.value as ShipmentStatus)}
          className="rounded-lg border border-vigo-gray-200 bg-white px-2.5 py-1 text-xs font-semibold uppercase text-vigo-gray-800 focus:border-vigo-blue focus:outline-none"
        >
          {SHIPMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace('_', ' ')}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'updated_at',
      label: 'Last Update',
      sortable: true,
      render: (s) => (
        <span className="text-xs text-vigo-gray-500">
          {new Date(s.updated_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Shipments</h1>
          <p className="text-sm text-vigo-gray-500">
            Track courier dispatches, transit movements and deliveries.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-vigo-gray-200">
        {['all', ...SHIPMENT_STATUSES].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold capitalize transition-colors ${
              statusFilter === st
                ? 'border-vigo-blue text-vigo-blue'
                : 'border-transparent text-vigo-gray-500 hover:text-vigo-gray-900'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
        <input
          type="text"
          placeholder="Search by order ID, carrier or AWB number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-vigo-gray-200 bg-white py-2 pl-10 pr-4 text-sm text-vigo-gray-900 placeholder:text-vigo-gray-400 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          emptyMessage="No shipments tracked yet."
        />
      </div>
    </div>
  );
}
