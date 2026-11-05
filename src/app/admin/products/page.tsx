'use client';

/* ===================================================================
   Admin — Products List Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Plus, Package, Search, AlertCircle, Copy, CheckCircle2, ExternalLink, Zap, RefreshCw } from 'lucide-react';
import DataTable, { type Column } from '@/components/admin/DataTable';
import { createClient } from '@/lib/supabase/client';
import { formatPrice } from '@/lib/utils';
import type { Product } from '@/types';

export default function AdminProductsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);

  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '***REMOVED_PHONE_NUMBER***';

  const handleSyncAll = async () => {
    try {
      setSyncingAll(true);
      setSyncSuccessMessage(null);
      const res = await fetch('/api/lnkbio/sync', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to sync');
      setSyncSuccessMessage(json.message || 'All products successfully synced to Lnk.Bio profile!');
      setTimeout(() => setSyncSuccessMessage(null), 6000);
    } catch (err: unknown) {
      const e = err as Error;
      alert(`Sync failed: ${e.message}`);
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncOne = async (product: Product) => {
    try {
      setSyncingId(product.id);
      const res = await fetch('/api/lnkbio/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: product.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to sync');
      alert(`"${product.name}" published to https://lnk.bio/VigoStores!`);
    } catch (err: unknown) {
      const e = err as Error;
      alert(`Failed to sync: ${e.message}`);
    } finally {
      setSyncingId(null);
    }
  };

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/products?active=false');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load products');
      setProducts(json.data || []);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleDelete = async (row: Product) => {
    if (!confirm(`Are you sure you want to delete "${row.name}"?`)) return;

    try {
      const res = await fetch(`/api/products?id=${row.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete');
      setProducts((prev) => prev.filter((p) => p.id !== row.id));
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  };

  const filtered = products.filter((p) => {
    const q = search.toLowerCase().trim();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q)) ||
      (p.category?.name && p.category.name.toLowerCase().includes(q))
    );
  });

  const columns: Column<Product>[] = [
    {
      key: 'image',
      label: 'Image',
      render: (p) => (
        <div className="relative h-12 w-12 overflow-hidden rounded-lg bg-vigo-gray-100 border border-vigo-gray-200">
          {p.images && p.images.length > 0 ? (
            <Image src={p.images[0]} alt={p.name} fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Package className="h-5 w-5 text-vigo-gray-400" />
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'name',
      label: 'Product',
      sortable: true,
      render: (p) => (
        <div>
          <div className="font-semibold text-vigo-gray-900 line-clamp-1">{p.name}</div>
          <div className="text-xs text-vigo-gray-500 font-mono">SKU: {p.sku || 'N/A'}</div>
        </div>
      ),
    },
    {
      key: 'price',
      label: 'Price',
      sortable: true,
      render: (p) => (
        <div>
          <span className="font-bold text-vigo-gray-900">{formatPrice(p.price)}</span>
          {p.compare_at_price && (
            <span className="ml-2 text-xs text-vigo-gray-400 line-through">
              {formatPrice(p.compare_at_price)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'stock_qty',
      label: 'Stock',
      sortable: true,
      render: (p) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            p.stock_qty > 10
              ? 'bg-emerald-50 text-emerald-700'
              : p.stock_qty > 0
              ? 'bg-amber-50 text-amber-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          {p.stock_qty > 0 ? `${p.stock_qty} in stock` : 'Out of stock'}
        </span>
      ),
    },
    {
      key: 'lnk_bio',
      label: 'Lnk.Bio WhatsApp Link',
      render: (p) => {
        const text = encodeURIComponent(
          `Hi VIGO STORE! I want to order:\n🛍️ *${p.name}*\n💰 Price: ${formatPrice(p.price)}\n\nPlease share delivery details.`
        );
        const url = `https://wa.me/${whatsappNumber}?text=${text}`;
        const isCopied = copiedId === p.id;

        return (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                navigator.clipboard.writeText(url);
                setCopiedId(p.id);
                setTimeout(() => setCopiedId(null), 2000);
              }}
              title="Copy WhatsApp order link"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              {isCopied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-emerald-600" />}
              <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
            </button>
            <button
              onClick={() => handleSyncOne(p)}
              disabled={syncingId === p.id}
              title="Publish or update this product directly on https://lnk.bio/VigoStores"
              className="inline-flex items-center gap-1 rounded-lg border border-purple-300 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-800 hover:bg-purple-100 transition-colors disabled:opacity-50"
            >
              {syncingId === p.id ? (
                <RefreshCw className="h-3 w-3 text-purple-600 animate-spin" />
              ) : (
                <Zap className="h-3 w-3 text-purple-600" />
              )}
              <span>Push Lnk.Bio</span>
            </button>
          </div>
        );
      },
    },
    {
      key: 'category',
      label: 'Category',
      render: (p) => (
        <span className="text-sm text-vigo-gray-600">
          {p.category?.name || 'Uncategorized'}
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (p) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            p.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
          }`}
        >
          {p.is_active ? 'Active' : 'Draft'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Products</h1>
          <p className="text-sm text-vigo-gray-500">
            Manage your catalogue, prices, stock levels and live Lnk.Bio links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncAll}
            disabled={syncingAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400 bg-purple-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-purple-700 shadow-sm transition-colors disabled:opacity-60"
          >
            {syncingAll ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            <span>{syncingAll ? 'Syncing...' : '⚡ Sync All to Lnk.Bio'}</span>
          </button>
          <a
            href="https://lnk.bio/VigoStores"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
          >
            <span>Live Lnk.Bio Profile</span>
            <ExternalLink className="h-3.5 w-3.5 text-vigo-blue" />
          </a>
          <Link
            href="/admin/products/new?source=meesho"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:from-purple-700 hover:to-pink-700 shadow-sm transition-all"
          >
            <Zap className="h-4 w-4 fill-current" />
            <span>⚡ Add from Meesho</span>
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-vigo-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-vigo-blue-dark transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </Link>
        </div>
      </div>

      {syncSuccessMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{syncSuccessMessage}</span>
          <a
            href="https://lnk.bio/VigoStores"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto font-semibold underline hover:text-emerald-900"
          >
            Open Live Profile ↗
          </a>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
        <input
          type="text"
          placeholder="Search by name, SKU or category..."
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
          emptyMessage="No products found in the catalog."
          onRowClick={(row) => router.push(`/admin/products/${row.id}/edit`)}
          onEdit={(row) => router.push(`/admin/products/${row.id}/edit`)}
          onDelete={(row) => handleDelete(row)}
        />
      </div>
    </div>
  );
}
