'use client';

/* ===================================================================
   Admin — Meesho Dropshipping & Reseller Automation Hub
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Truck,
  Copy,
  CheckCircle2,
  ExternalLink,
  Download,
  IndianRupee,
  Package,
  Clock,
  Check,
  Search,
  Loader2,
  AlertCircle,
  TrendingUp,
  RefreshCw,
  MessageSquare,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPrice } from '@/lib/utils';
import { formatMeeshoClipboardAddress, generateMeeshoBulkCsv } from '@/lib/meesho';
import type { Order } from '@/types';

export default function AdminMeeshoPage() {
  const supabase = createClient();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Fulfillment Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [meeshoOrderId, setMeeshoOrderId] = useState('');
  const [carrier, setCarrier] = useState('Delhivery (Meesho)');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [baseCost, setBaseCost] = useState('');
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [savingFulfill, setSavingFulfill] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/orders');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Meesho orders');
      setOrders(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load Meesho orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCopyAddress = (order: Order) => {
    const item = order.order_items?.[0];
    const text = formatMeeshoClipboardAddress(order, order.customer, item?.product);
    navigator.clipboard.writeText(text);
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2500);
  };

  const handleOpenFulfillModal = (order: Order) => {
    setSelectedOrder(order);
    setMeeshoOrderId(order.meesho_order_id || '');
    const shipment = Array.isArray(order.shipment) ? order.shipment[0] : order.shipment;
    setCarrier(shipment?.carrier || 'Delhivery (Meesho)');
    setTrackingNumber(shipment?.tracking_number || '');
    const item = order.order_items?.[0];
    setBaseCost(item?.product?.meesho_base_cost?.toString() || '');
    setNotifyCustomer(true);
  };

  const handleSaveFulfill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setSavingFulfill(true);
      const res = await fetch('/api/meesho/fulfill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: selectedOrder.id,
          meesho_order_id: meeshoOrderId.trim() || null,
          carrier: carrier.trim() || null,
          tracking_number: trackingNumber.trim() || null,
          base_cost: baseCost ? parseFloat(baseCost) : undefined,
          notify_customer: notifyCustomer,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update Meesho fulfillment');

      setSelectedOrder(null);
      fetchOrders();
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setSavingFulfill(false);
    }
  };

  const handleExportCsv = () => {
    const csvContent = generateMeeshoBulkCsv(orders);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Meesho_Orders_VIGO_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Metrics
  const pendingMeesho = orders.filter((o) => !o.meesho_order_id && o.status !== 'cancelled');
  const fulfilledMeesho = orders.filter((o) => Boolean(o.meesho_order_id));
  const totalMargin = orders.reduce((sum, o) => sum + (o.margin_profit || 0), 0);

  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const shipment = Array.isArray(o.shipment) ? o.shipment[0] : o.shipment;
    const tracking = shipment?.tracking_number || '';
    return (
      o.id.toLowerCase().includes(q) ||
      (o.meesho_order_id && o.meesho_order_id.toLowerCase().includes(q)) ||
      (o.customer?.name && o.customer.name.toLowerCase().includes(q)) ||
      (o.customer?.phone && o.customer.phone.includes(q)) ||
      tracking.toLowerCase().includes(q)
    );
  });

  const getTrackingUrl = (carrierName: string, awb: string) => {
    const c = carrierName.toLowerCase();
    if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${awb}`;
    if (c.includes('bluedart')) return `https://www.bluedart.com/tracking?trackNumber=${awb}`;
    if (c.includes('dtdc')) return `https://www.dtdc.in/tracking/tracking_results.asp?trno=${awb}`;
    if (c.includes('xpressbees')) return `https://www.xpressbees.com/track?awb=${awb}`;
    if (c.includes('shadowfax')) return `https://tracker.shadowfax.in/#/track?orderId=${awb}`;
    return `https://shiprocket.co/tracking/${awb}`;
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">
            Meesho Dropshipping Automation
          </h1>
          <p className="text-sm text-vigo-gray-500">
            Automatically package WhatsApp customer delivery addresses, add your profit margin & sync Meesho courier tracking.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchOrders()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3 py-2 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-vigo-gray-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Export Bulk CSV</span>
          </button>

          <a
            href="https://supplier.meesho.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-pink-700 transition-colors"
          >
            <span>Open Meesho Supplier</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between text-amber-700 text-xs font-semibold uppercase">
            <span>Awaiting Meesho Placement</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-900">{pendingMeesho.length}</div>
          <p className="mt-1 text-xs text-amber-700">Orders ready to place with supplier</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-semibold uppercase">
            <span>Dispatched on Meesho</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-900">{fulfilledMeesho.length}</div>
          <p className="mt-1 text-xs text-emerald-700">Supplied with courier AWB tracking</p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between text-blue-700 text-xs font-semibold uppercase">
            <span>Logged Net Margin</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-blue-900">{formatPrice(totalMargin)}</div>
          <p className="mt-1 text-xs text-blue-700">Customer Price minus Meesho Base Cost</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
        <input
          type="text"
          placeholder="Search by Order ID, customer, Meesho ID, or Tracking..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-vigo-gray-200 bg-white py-2 pl-10 pr-4 text-sm text-vigo-gray-900 placeholder:text-vigo-gray-400 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
        />
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-vigo-gray-100 bg-vigo-gray-50/80 px-6 py-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-vigo-gray-900 flex items-center gap-2">
            <Package className="h-4 w-4 text-vigo-blue" />
            <span>Orders Ready for Dropship Fulfillment ({filteredOrders.length})</span>
          </h2>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 text-center text-vigo-gray-500">
            <Package className="mx-auto h-12 w-12 text-vigo-gray-300 mb-2" />
            <p className="font-medium">No customer orders found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-vigo-gray-600">
              <thead className="border-b border-vigo-gray-200 bg-vigo-gray-50 text-xs uppercase font-semibold text-vigo-gray-700">
                <tr>
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Customer Details</th>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Price</th>
                  <th className="px-6 py-4">Payment</th>
                  <th className="px-6 py-4">Meesho ID</th>
                  <th className="px-6 py-4">Courier Tracking ID</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vigo-gray-100">
                {filteredOrders.map((o) => {
                  const item = o.order_items?.[0];
                  const isCopied = copiedOrderId === o.id;
                  const isFulfilled = Boolean(o.meesho_order_id);
                  const shipment = Array.isArray(o.shipment) ? o.shipment[0] : o.shipment;
                  const tracking = shipment?.tracking_number;
                  const carrierName = shipment?.carrier || 'Delhivery (Meesho)';

                  const phone = o.customer?.phone?.replace(/\D/g, '') || '';
                  const dispatchMsg = encodeURIComponent(
                    `📦 *VIGO STORE DISPATCH UPDATE* 🚚\n\nHello ${o.customer?.name || 'Customer'}! Your order *#${o.id.slice(0, 8)}* has shipped via *${carrierName}*!\n🔖 *Tracking ID:* ${tracking || 'In Transit'}\n\nTrack here: ${tracking ? getTrackingUrl(carrierName, tracking) : 'https://lnk.bio/VigoStores'}\n\nThank you for shopping with VIGO STORE! ✨`
                  );
                  const waDispatchUrl = `https://wa.me/91${phone.replace(/^91/, '')}?text=${dispatchMsg}`;

                  return (
                    <tr key={o.id} className="hover:bg-vigo-gray-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-vigo-gray-900">
                        <Link href={`/admin/orders/${o.id}`} className="text-vigo-blue hover:underline">
                          #{o.id.slice(0, 8)}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-vigo-gray-900">{o.customer?.name}</div>
                        <div className="text-xs text-vigo-gray-500 font-mono">+91 {o.customer?.phone}</div>
                        <div className="text-xs text-vigo-gray-600 max-w-xs truncate mt-0.5">
                          {o.customer?.address ? `${o.customer.address}, ${o.customer.city || ''} (${o.customer.pincode || ''})` : 'Address pending'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-vigo-gray-900 line-clamp-1">
                          {item?.product?.name || 'Catalog Item'}
                        </div>
                        {item?.product?.meesho_product_id && (
                          <div className="text-xs text-pink-700 font-mono">
                            Meesho Code: {item.product.meesho_product_id}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 font-bold text-vigo-gray-900">
                        {formatPrice(o.total)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                            o.payment_method === 'cod'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {o.payment_method}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {isFulfilled ? (
                          <div className="text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <Check className="h-3 w-3" />
                              <span>{o.meesho_order_id}</span>
                            </span>
                            {o.margin_profit && (
                              <div className="text-[11px] text-blue-700 font-semibold mt-1">
                                Profit: +{formatPrice(o.margin_profit)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            Pending Placement
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {tracking ? (
                          <div className="space-y-1">
                            <a
                              href={getTrackingUrl(carrierName, tracking)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-xs font-bold text-vigo-blue bg-blue-50 px-2 py-0.5 rounded border border-blue-200 hover:underline"
                            >
                              <Truck className="h-3 w-3" />
                              <span>{tracking}</span>
                              <ExternalLink className="h-2.5 w-2.5 text-vigo-gray-400" />
                            </a>
                            <div className="text-[10px] text-vigo-gray-500">{carrierName}</div>
                            <a
                              href={waDispatchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                            >
                              <MessageSquare className="h-3 w-3 text-emerald-600" />
                              <span>Send on WhatsApp</span>
                            </a>
                          </div>
                        ) : (
                          <span className="text-xs text-vigo-gray-400">No tracking yet</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleCopyAddress(o)}
                            title="Copy customer address, phone, and margin formatted for Meesho"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50 px-2.5 py-1.5 text-xs font-bold text-pink-700 hover:bg-pink-100 transition-colors"
                          >
                            {isCopied ? <CheckCircle2 className="h-3.5 w-3.5 text-pink-600" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{isCopied ? 'Copied!' : 'Copy Meesho'}</span>
                          </button>

                          <button
                            onClick={() => handleOpenFulfillModal(o)}
                            className="inline-flex items-center gap-1 rounded-xl bg-vigo-blue px-3 py-1.5 text-xs font-bold text-white hover:bg-vigo-blue-dark transition-colors"
                          >
                            <span>{isFulfilled ? 'Update AWB' : 'Mark Placed'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Meesho Fulfillment Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-vigo-gray-900 border-b border-vigo-gray-100 pb-3">
              Fulfill on Meesho — Order #{selectedOrder.id.slice(0, 8)}
            </h3>

            <form onSubmit={handleSaveFulfill} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Meesho Order Number / ID *
                </label>
                <input
                  type="text"
                  required
                  value={meeshoOrderId}
                  onChange={(e) => setMeeshoOrderId(e.target.value)}
                  placeholder="e.g. MSH-987654321"
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2 text-sm font-mono text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Meesho Base Cost (Supplier Price in ₹)
                </label>
                <input
                  type="number"
                  value={baseCost}
                  onChange={(e) => setBaseCost(e.target.value)}
                  placeholder="e.g. 299"
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                />
                {baseCost && (
                  <p className="mt-1 text-xs text-emerald-600 font-semibold">
                    Estimated Profit Margin: +{formatPrice(Math.max(0, selectedOrder.total - parseFloat(baseCost)))}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    Courier Partner
                  </label>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full rounded-xl border border-vigo-gray-200 px-3 py-2 text-xs font-medium text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  >
                    <option value="Delhivery (Meesho)">Delhivery (Meesho)</option>
                    <option value="Shadowfax (Meesho)">Shadowfax (Meesho)</option>
                    <option value="XpressBees (Meesho)">XpressBees (Meesho)</option>
                    <option value="BlueDart">BlueDart</option>
                    <option value="DTDC">DTDC</option>
                    <option value="India Post Speed Post">India Post Speed Post</option>
                    <option value="Other Courier">Other Courier</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    AWB Tracking Number
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. DEL7891011"
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2 text-sm font-mono text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-vigo-gray-700">
                  <input
                    type="checkbox"
                    checked={notifyCustomer}
                    onChange={(e) => setNotifyCustomer(e.target.checked)}
                    className="h-4 w-4 rounded border-vigo-gray-300 text-vigo-blue focus:ring-vigo-blue"
                  />
                  <span>Automatically send WhatsApp dispatch message with tracking ID to customer</span>
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-vigo-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-vigo-gray-600 hover:bg-vigo-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFulfill}
                  className="inline-flex items-center gap-2 rounded-xl bg-vigo-blue px-5 py-2 text-sm font-semibold text-white hover:bg-vigo-blue-dark disabled:opacity-50"
                >
                  {savingFulfill && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save & Sync</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
