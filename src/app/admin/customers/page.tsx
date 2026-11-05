'use client';

/* ===================================================================
   Admin — Customers Management Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import { Users, Search, Phone, MapPin, Loader2, AlertCircle } from 'lucide-react';
import DataTable, { type Column } from '@/components/admin/DataTable';
import { createClient } from '@/lib/supabase/client';
import type { Customer } from '@/types';

export default function AdminCustomersPage() {
  const supabase = createClient();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/customers');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load customers');
      setCustomers(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase().trim();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.city && c.city.toLowerCase().includes(q)) ||
      (c.state && c.state.toLowerCase().includes(q)) ||
      (c.pincode && c.pincode.includes(q))
    );
  });

  const columns: Column<Customer>[] = [
    {
      key: 'name',
      label: 'Customer Name',
      sortable: true,
      render: (c) => (
        <div>
          <div className="font-semibold text-vigo-gray-900">{c.name}</div>
          {c.email && <div className="text-xs text-vigo-gray-500">{c.email}</div>}
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone / WhatsApp',
      render: (c) => (
        <a
          href={`https://wa.me/91${c.phone.replace(/^91/, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-mono text-sm text-vigo-blue hover:underline"
        >
          <Phone className="h-3.5 w-3.5" />
          <span>+91 {c.phone}</span>
        </a>
      ),
    },
    {
      key: 'city',
      label: 'Location',
      render: (c) => (
        <div className="text-sm text-vigo-gray-700">
          {c.city || c.state ? `${c.city || ''}${c.city && c.state ? ', ' : ''}${c.state || ''}` : '—'}
        </div>
      ),
    },
    {
      key: 'pincode',
      label: 'Pincode',
      render: (c) => (
        <span className="font-mono text-xs text-vigo-gray-600">
          {c.pincode || '—'}
        </span>
      ),
    },
    {
      key: 'created_at',
      label: 'Joined',
      sortable: true,
      render: (c) => (
        <span className="text-xs text-vigo-gray-500">
          {new Date(c.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Customers</h1>
          <p className="text-sm text-vigo-gray-500">
            View customer details, shipping addresses and WhatsApp contacts.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
        <input
          type="text"
          placeholder="Search by name, phone, city or pincode..."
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
          emptyMessage="No customer records found."
        />
      </div>
    </div>
  );
}
