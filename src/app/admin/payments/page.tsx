'use client';

/* ===================================================================
   Admin — UPI Payments Verification & COD Reconciliation
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  Clock,
  XCircle,
  Search,
  Loader2,
  AlertCircle,
  Check,
  X,
  QrCode,
} from 'lucide-react';
import DataTable, { type Column } from '@/components/admin/DataTable';
import { createClient } from '@/lib/supabase/client';
import { formatPrice } from '@/lib/utils';
import type { Payment } from '@/types';

export default function AdminPaymentsPage() {
  const supabase = createClient();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const url = filterStatus !== 'all' ? `/api/payments?status=${filterStatus}` : '/api/payments';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load payments');
      setPayments(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleVerify = async (paymentId: string, status: 'paid' | 'failed') => {
    try {
      setActionLoading(paymentId);
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_id: paymentId, status }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to verify payment');

      setPayments((prev) =>
        prev.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status,
                verified_at: status === 'paid' ? new Date().toISOString() : null,
              }
            : p
        )
      );
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = payments.filter((p) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      p.order_id.toLowerCase().includes(q) ||
      (p.utr_number && p.utr_number.includes(q)) ||
      (p.upi_id && p.upi_id.toLowerCase().includes(q))
    );
  });

  const columns: Column<Payment>[] = [
    {
      key: 'order_id',
      label: 'Order ID',
      render: (p) => (
        <Link
          href={`/admin/orders/${p.order_id}`}
          className="font-mono text-xs font-semibold text-vigo-blue hover:underline"
        >
          #{p.order_id.slice(0, 8)}
        </Link>
      ),
    },
    {
      key: 'payment_method',
      label: 'Method',
      render: (p) => (
        <span className="inline-flex items-center gap-1 font-bold text-xs uppercase px-2 py-0.5 rounded bg-vigo-gray-100 text-vigo-gray-800">
          {p.payment_method === 'upi' ? <QrCode className="h-3 w-3 text-vigo-blue" /> : null}
          <span>{p.payment_method || 'UPI'}</span>
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      render: (p) => (
        <span className="font-bold text-vigo-gray-900">{formatPrice(p.amount)}</span>
      ),
    },
    {
      key: 'utr_number',
      label: 'UPI UTR / Ref Number',
      render: (p) => (
        <div>
          {p.utr_number ? (
            <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              {p.utr_number}
            </span>
          ) : (
            <span className="text-xs text-vigo-gray-400">
              {p.payment_method === 'cod' ? 'Pay on delivery' : 'Awaiting customer UTR'}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (p) => {
        const isPaid = p.status === 'paid';
        return (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
              isPaid
                ? 'bg-emerald-50 text-emerald-700'
                : p.status === 'pending'
                ? 'bg-amber-50 text-amber-700'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {isPaid ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            <span>{p.status}</span>
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Verification Action',
      render: (p) => {
        if (p.status === 'paid') {
          return (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              <span>Verified & Paid</span>
            </span>
          );
        }

        const isBusy = actionLoading === p.id;

        return (
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleVerify(p.id, 'paid')}
              disabled={isBusy}
              title="Confirm payment received in bank statement"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
              <span>Approve</span>
            </button>
            <button
              onClick={() => handleVerify(p.id, 'failed')}
              disabled={isBusy}
              title="Reject invalid transaction"
              className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-200 disabled:opacity-50"
            >
              <X className="h-3 w-3" />
              <span>Reject</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">UPI Payments</h1>
          <p className="text-sm text-vigo-gray-500">
            Verify customer 12-digit UPI UTR references and manage Cash on Delivery receipts.
          </p>
        </div>
      </div>

      {/* Security alert box */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <ShieldCheck className="h-5 w-5 text-vigo-blue shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <span className="font-bold">UPI Verification Protocol:</span> Match the 12-digit UTR number and amount against your UPI app (Google Pay, PhonePe, Paytm, BHIM or Bank passbook). Click <strong>Approve</strong> once the credit appears in your account.
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-vigo-gray-200">
        {['all', 'pending', 'paid', 'failed'].map((st) => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold capitalize transition-colors ${
              filterStatus === st
                ? 'border-vigo-blue text-vigo-blue'
                : 'border-transparent text-vigo-gray-500 hover:text-vigo-gray-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
        <input
          type="text"
          placeholder="Search by order ID, 12-digit UTR, or UPI ID..."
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
          emptyMessage="No payment transactions logged."
        />
      </div>
    </div>
  );
}
