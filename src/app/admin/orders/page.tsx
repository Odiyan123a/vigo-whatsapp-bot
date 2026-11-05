'use client';

/* ===================================================================
   Admin — Orders Management Page
   Features: Real-time Live 3s Polling, Web Audio New Order Alerts,
             CSV Export, WhatsApp Dispatch, Courier Tracking, Auto-sync
   =================================================================== */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingCart,
  Search,
  Eye,
  Loader2,
  AlertCircle,
  Truck,
  MessageSquare,
  ExternalLink,
  RefreshCw,
  Clock,
  CheckCircle2,
  Download,
  Bell,
  Radio,
  Sparkles,
  X,
  Volume2,
  Trash2,
  CheckSquare,
  Square,
} from 'lucide-react';
import DataTable, { type Column } from '@/components/admin/DataTable';
import { formatPrice } from '@/lib/utils';
import type { Order, OrderStatus } from '@/types';

const STATUS_TABS: { label: string; value: OrderStatus | 'all' }[] = [
  { label: 'All Orders', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Processing', value: 'processing' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function AdminOrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<OrderStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Live Auto-Refresh State
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSynced, setLastSynced] = useState<Date>(new Date());
  const [isSyncing, setIsSyncing] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState<{
    id: string;
    customerName: string;
    total: number;
    product: string;
  } | null>(null);

  // Order Deletion & Multi-selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const ordersRef = useRef<Order[]>([]);
  ordersRef.current = orders;

  // Sound chime for new incoming orders
  const playNotificationSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1); // A5
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // AudioContext might require initial user interaction
    }
  };

  const fetchOrders = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setIsSyncing(true);
      setError(null);

      const url = selectedTab !== 'all' ? `/api/orders?status=${selectedTab}` : '/api/orders';
      const res = await fetch(url, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load orders');

      const incomingOrders: Order[] = json.data || [];

      // Check if a brand new order arrived while auto-refreshing
      if (silent && ordersRef.current.length > 0 && incomingOrders.length > 0) {
        const existingIds = new Set(ordersRef.current.map((o) => o.id));
        const brandNew = incomingOrders.find((o) => !existingIds.has(o.id));

        if (brandNew) {
          playNotificationSound();
          setNewOrderAlert({
            id: brandNew.id.slice(0, 8),
            customerName: brandNew.customer?.name || 'Customer',
            total: brandNew.total,
            product:
              brandNew.order_items?.[0]?.product?.name ||
              (brandNew.order_items?.[0] as any)?.product_name ||
              'Trending Item',
          });
        }
      }

      setOrders(incomingOrders);
      setLastSynced(new Date());
    } catch (err: unknown) {
      if (!silent) {
        setError((err as Error).message || 'Failed to load orders');
      }
    } finally {
      if (!silent) setLoading(false);
      setIsSyncing(false);
    }
  }, [selectedTab]);

  // Initial load
  useEffect(() => {
    fetchOrders(false);
  }, [fetchOrders]);

  // Real-time Live Polling every 3 seconds
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchOrders(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchOrders]);

  // Export Orders as CSV
  const handleExportCSV = () => {
    if (!orders.length) return;
    const headers = [
      'Order ID',
      'Customer Name',
      'Phone',
      'Address',
      'City',
      'State',
      'Pincode',
      'Items Count',
      'Total (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Tracking ID',
      'Created At',
    ];

    const rows = orders.map((o) => {
      const tracking = (o.shipment as any)?.[0]?.tracking_number || (o.shipment as any)?.tracking_number || '';
      return [
        o.id.slice(0, 8),
        `"${(o.customer?.name || '').replace(/"/g, '""')}"`,
        `"${o.customer?.phone || ''}"`,
        `"${(o.delivery_address || o.customer?.address || '').replace(/"/g, '""')}"`,
        `"${(o.delivery_city || o.customer?.city || '').replace(/"/g, '""')}"`,
        `"${(o.delivery_state || o.customer?.state || '').replace(/"/g, '""')}"`,
        o.delivery_pincode || o.customer?.pincode || '',
        o.order_items?.length || 0,
        o.total,
        o.payment_method,
        o.payment_status,
        o.status,
        tracking,
        new Date(o.created_at).toLocaleString('en-IN'),
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `vigo_orders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filtered = orders.filter((o) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const tracking =
      (o.shipment as any)?.[0]?.tracking_number ||
      (o.shipment as any)?.tracking_number ||
      '';
    return (
      o.id.toLowerCase().includes(q) ||
      (o.customer?.name && o.customer.name.toLowerCase().includes(q)) ||
      (o.customer?.phone && o.customer.phone.includes(q)) ||
      (o.customer?.city && o.customer.city.toLowerCase().includes(q)) ||
      tracking.toLowerCase().includes(q)
    );
  });

  const getTrackingInfo = (order: Order) => {
    const shipment = Array.isArray(order.shipment) ? order.shipment[0] : order.shipment;
    if (shipment?.tracking_number) {
      return {
        carrier: shipment.carrier || 'Delhivery',
        trackingNumber: shipment.tracking_number,
      };
    }
    return null;
  };

  const getTrackingUrl = (carrier: string, trackingNumber: string) => {
    const c = carrier.toLowerCase();
    if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${trackingNumber}`;
    if (c.includes('bluedart')) return `https://www.bluedart.com/tracking?trackNumber=${trackingNumber}`;
    if (c.includes('dtdc')) return `https://www.dtdc.in/tracking/tracking_results.asp?trno=${trackingNumber}`;
    if (c.includes('xpressbees')) return `https://www.xpressbees.com/track?awb=${trackingNumber}`;
    if (c.includes('shadowfax')) return `https://tracker.shadowfax.in/#/track?orderId=${trackingNumber}`;
    return `https://shiprocket.co/tracking/${trackingNumber}`;
  };

  // Selection helpers
  const handleToggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAllSelected = filtered.length > 0 && selectedIds.length === filtered.length;
  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((o) => o.id));
    }
  };

  // Delete single order
  const handleDeleteSingle = async (orderId: string, orderNumber: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete order #${orderNumber}?\nThis will permanently remove the order, items and payment details.`
      )
    ) {
      return;
    }

    try {
      setDeletingId(orderId);
      const res = await fetch(`/api/orders/${orderId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete order');

      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedIds((prev) => prev.filter((id) => id !== orderId));
      setActionMessage({ type: 'success', text: `Order #${orderNumber} was deleted successfully.` });
      setTimeout(() => setActionMessage(null), 3500);
    } catch (err: unknown) {
      setActionMessage({ type: 'error', text: (err as Error).message || 'Failed to delete order' });
      setTimeout(() => setActionMessage(null), 5000);
    } finally {
      setDeletingId(null);
    }
  };

  // Delete selected orders in batch
  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Are you sure you want to permanently delete the ${selectedIds.length} selected order(s)?\nThis action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setIsDeletingBatch(true);
      const res = await fetch('/api/orders', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete selected orders');

      const deletedSet = new Set(selectedIds);
      setOrders((prev) => prev.filter((o) => !deletedSet.has(o.id)));
      setSelectedIds([]);
      setActionMessage({ type: 'success', text: `Successfully deleted ${deletedSet.size} order(s).` });
      setTimeout(() => setActionMessage(null), 3500);
    } catch (err: unknown) {
      setActionMessage({ type: 'error', text: (err as Error).message || 'Failed to delete selected orders' });
      setTimeout(() => setActionMessage(null), 5000);
    } finally {
      setIsDeletingBatch(false);
    }
  };

  // Clear all orders
  const handleClearAll = async () => {
    if (orders.length === 0) return;
    const confirmText = window.prompt(
      `⚠️ PERMANENT BULK DELETION:\nThis will permanently delete ALL ${orders.length} orders from the store database!\n\nTo confirm, please type "DELETE ALL" below:`
    );
    if (!confirmText || confirmText.trim().toUpperCase() !== 'DELETE ALL') {
      if (confirmText !== null) {
        alert('Action cancelled: Confirmation text did not match "DELETE ALL".');
      }
      return;
    }

    try {
      setIsDeletingBatch(true);
      const res = await fetch('/api/orders?all=true', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to clear all orders');

      setOrders([]);
      setSelectedIds([]);
      setActionMessage({ type: 'success', text: 'All store orders have been permanently cleared!' });
      setTimeout(() => setActionMessage(null), 4000);
    } catch (err: unknown) {
      setActionMessage({ type: 'error', text: (err as Error).message || 'Failed to clear orders' });
      setTimeout(() => setActionMessage(null), 5000);
    } finally {
      setIsDeletingBatch(false);
    }
  };

  const columns: Column<Order>[] = [
    {
      key: 'select',
      label: 'Select',
      className: 'w-10 text-center',
      render: (o) => (
        <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={selectedIds.includes(o.id)}
            onChange={() => handleToggleSelectOne(o.id)}
            aria-label={`Select order ${o.id.slice(0, 8)}`}
            className="h-4 w-4 rounded border-vigo-gray-300 text-vigo-blue focus:ring-vigo-blue cursor-pointer"
          />
        </div>
      ),
    },
    {
      key: 'id',
      label: 'Order ID',
      render: (o) => (
        <div className="flex flex-col">
          <Link
            href={`/admin/orders/${o.id}`}
            className="font-mono text-xs font-bold text-vigo-blue hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            #{o.id.slice(0, 8)}
          </Link>
          <span className="text-[10px] text-vigo-gray-400">
            {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (o) => (
        <div>
          <div className="font-semibold text-vigo-gray-900">
            {o.customer?.name || 'Guest'}
          </div>
          <div className="text-xs text-vigo-gray-500 font-mono">+91 {o.customer?.phone}</div>
          <div className="text-[11px] text-vigo-gray-400 truncate max-w-[150px]">
            {o.delivery_city || o.customer?.city || ''}
          </div>
        </div>
      ),
    },
    {
      key: 'items',
      label: 'Items',
      render: (o) => (
        <div>
          <span className="text-sm font-medium text-vigo-gray-800">
            {o.order_items?.[0]?.product?.name || (o.order_items?.[0] as any)?.product_name || '1 Product'}
          </span>
          {(o.order_items?.length || 0) > 1 && (
            <div className="text-[11px] text-vigo-gray-400">
              +{o.order_items!.length - 1} more item(s)
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'total',
      label: 'Total',
      sortable: true,
      render: (o) => {
        const isCod = (o.payment_method || '').toLowerCase() === 'cod';
        return (
          <div>
            <div className="font-bold text-vigo-gray-900">{formatPrice(o.total)}</div>
            <div className="text-xs uppercase font-semibold tracking-wider">
              {isCod ? (
                <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                  🚚 COD
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-blue-700 font-bold">
                  💳 UPI Direct
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'payment_status',
      label: 'Payment',
      render: (o) => {
        const isPaid = o.payment_status === 'paid';
        const isCod = (o.payment_method || '').toLowerCase() === 'cod';
        const proofMatch = o.notes?.match(/https:\/\/[^\s]+payment-proofs\/[^\s]+/);
        const proofUrl = proofMatch ? proofMatch[0] : null;

        return (
          <div className="flex flex-col gap-1 items-start">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isCod
                  ? 'bg-amber-50 text-amber-800 border border-amber-300 font-bold'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {isPaid
                ? '✓ Paid (UPI)'
                : isCod
                ? '🚚 Pay on Delivery (COD)'
                : '⏳ Pending Payment'}
            </span>
            {proofUrl && (
              <a
                href={proofUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 transition-colors"
                title="View Customer Payment Screenshot"
              >
                📸 View Screenshot
              </a>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (o) => {
        const colors: Record<OrderStatus, string> = {
          pending: 'bg-amber-50 text-amber-700 border border-amber-200',
          confirmed: 'bg-blue-50 text-blue-700 border border-blue-200',
          processing: 'bg-purple-50 text-purple-700 border border-purple-200',
          shipped: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
          delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
          cancelled: 'bg-rose-50 text-rose-700 border border-rose-200',
          returned: 'bg-gray-100 text-gray-700 border border-gray-200',
        };
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
              colors[o.status] || 'bg-gray-100 text-gray-700'
            }`}
          >
            {o.status}
          </span>
        );
      },
    },
    {
      key: 'tracking',
      label: 'Courier Tracking',
      render: (o) => {
        const tracking = getTrackingInfo(o);
        if (tracking) {
          const trackUrl = getTrackingUrl(tracking.carrier, tracking.trackingNumber);
          return (
            <div className="flex flex-col gap-0.5">
              <a
                href={trackUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title="Click to track live package online"
                className="inline-flex items-center gap-1 font-mono text-xs font-bold text-vigo-blue hover:underline bg-blue-50 px-2 py-0.5 rounded border border-blue-200 w-fit"
              >
                <Truck className="h-3 w-3 text-vigo-blue shrink-0" />
                <span>{tracking.trackingNumber}</span>
                <ExternalLink className="h-2.5 w-2.5 text-vigo-gray-400" />
              </a>
              <span className="text-[10px] text-vigo-gray-500">{tracking.carrier}</span>
            </div>
          );
        }

        return (
          <Link
            href={`/admin/meesho`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200"
          >
            <Clock className="h-3 w-3" />
            <span>Assign Courier AWB</span>
          </Link>
        );
      },
    },
    {
      key: 'quick_actions',
      label: 'Actions',
      render: (o) => {
        const phone = o.customer?.phone?.replace(/\D/g, '') || '';
        const waText = encodeURIComponent(
          `Hi ${o.customer?.name || 'Customer'}! Regarding your VIGO STORE order #${o.id.slice(0, 8)}:\n`
        );
        const waUrl = `https://wa.me/91${phone.replace(/^91/, '')}?text=${waText}`;

        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Message customer on WhatsApp"
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition-colors"
            >
              <MessageSquare className="h-4 w-4" />
            </a>
            <Link
              href={`/admin/orders/${o.id}`}
              className="rounded-lg p-1.5 text-vigo-gray-500 hover:bg-vigo-gray-100 hover:text-vigo-gray-900 transition-colors"
              title="View full order details"
            >
              <Eye className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteSingle(o.id, o.id.slice(0, 8));
              }}
              disabled={deletingId === o.id}
              title="Delete this order"
              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
            >
              {deletingId === o.id ? (
                <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Real-time Order Popup Banner */}
      {newOrderAlert && (
        <div className="animate-bounce flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 shadow-lg text-emerald-900">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500 p-2 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-sm">
                🎉 New Order Received! #{newOrderAlert.id} from {newOrderAlert.customerName}
              </div>
              <div className="text-xs text-emerald-700">
                {newOrderAlert.product} • Total: {formatPrice(newOrderAlert.total)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/orders`}
              onClick={() => setNewOrderAlert(null)}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              View Order
            </Link>
            <button
              onClick={() => setNewOrderAlert(null)}
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header with Live Sync Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">
              Orders & Fulfillment
            </h1>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                autoRefresh
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-gray-50 text-gray-500 border-gray-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                }`}
              />
              <span>{autoRefresh ? 'Live Sync (Every 3s)' : 'Live Sync Paused'}</span>
            </div>
          </div>
          <p className="text-sm text-vigo-gray-500 mt-1">
            Real-time synchronization with WhatsApp Bot & Online Store. Last checked:{' '}
            {lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Pause / Resume Live Sync */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-sm transition-colors ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-vigo-gray-300 bg-white text-vigo-gray-700 hover:bg-vigo-gray-50'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${autoRefresh ? 'text-emerald-600 animate-spin' : ''}`} />
            <span>{autoRefresh ? 'Pause Sync' : 'Resume Live Sync'}</span>
          </button>

          {/* Manual Refresh Button */}
          <button
            onClick={() => fetchOrders(false)}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3 py-2 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-vigo-blue' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* Export to CSV Button */}
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3 py-2 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-vigo-gray-500" />
            <span>Export CSV</span>
          </button>

          {/* Meesho Hub Shortcut */}
          <Link
            href="/admin/meesho"
            className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-pink-700 shadow-sm transition-colors"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Meesho Hub</span>
          </Link>

          {/* Delete Selected (only visible when orders are selected) */}
          {selectedIds.length > 0 && (
            <button
              onClick={handleDeleteSelected}
              disabled={isDeletingBatch}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 shadow-sm transition-colors"
            >
              {isDeletingBatch ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Delete Selected ({selectedIds.length})</span>
            </button>
          )}

          {/* Clear All Orders */}
          <button
            onClick={handleClearAll}
            disabled={orders.length === 0 || isDeletingBatch}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 hover:border-rose-300 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Clear all orders from database"
          >
            {isDeletingBatch ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
            )}
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-vigo-gray-200">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.value === 'all'
              ? orders.length
              : orders.filter((o) => o.status === tab.value).length;
          return (
            <button
              key={tab.value}
              onClick={() => setSelectedTab(tab.value)}
              className={`shrink-0 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                selectedTab === tab.value
                  ? 'border-vigo-blue text-vigo-blue'
                  : 'border-transparent text-vigo-gray-500 hover:text-vigo-gray-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  selectedTab === tab.value
                    ? 'bg-vigo-blue/10 text-vigo-blue'
                    : 'bg-vigo-gray-100 text-vigo-gray-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Action Notification Toast */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl p-3 text-sm font-semibold border ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-gray-400 hover:text-gray-600 p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Bulk Selection Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
          <input
            type="text"
            placeholder="Search by order ID, customer name, phone, city or tracking..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-vigo-gray-200 bg-white py-2 pl-10 pr-4 text-sm text-vigo-gray-900 placeholder:text-vigo-gray-400 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
          />
        </div>

        {filtered.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleSelectAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3 py-2 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
            >
              {isAllSelected ? (
                <CheckSquare className="h-4 w-4 text-vigo-blue" />
              ) : (
                <Square className="h-4 w-4 text-vigo-gray-400" />
              )}
              <span>{isAllSelected ? 'Deselect All' : `Select All (${filtered.length})`}</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          emptyMessage="No orders found. Any new orders from WhatsApp or online store will appear here automatically."
          onRowClick={(row) => router.push(`/admin/orders/${row.id}`)}
        />
      </div>
    </div>
  );
}
