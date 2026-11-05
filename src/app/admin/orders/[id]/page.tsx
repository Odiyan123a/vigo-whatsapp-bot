'use client';

/* ===================================================================
   Admin — Order Details & Fulfillment Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Truck,
  CreditCard,
  User,
  MapPin,
  Package,
  Printer,
  Copy,
  ExternalLink,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatPrice } from '@/lib/utils';
import type { Order, OrderStatus, Shipment } from '@/types';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const supabase = createClient();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  // Shipment update form
  const [carrier, setCarrier] = useState('Delhivery');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipmentSaving, setShipmentSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!order) return;
    if (
      !window.confirm(
        `Are you sure you want to permanently delete Order #${order.id.slice(0, 8)}?\nThis action cannot be undone.`
      )
    ) {
      return;
    }
    try {
      setDeleting(true);
      const res = await fetch(`/api/orders/${order.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete order');
      router.push('/admin/orders');
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to delete order');
      setDeleting(false);
    }
  };

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/orders/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch order');

      setOrder(json.data);
      const shipment = Array.isArray(json.data.shipment) ? json.data.shipment[0] : json.data.shipment;
      if (shipment) {
        setCarrier(shipment.carrier || 'Delhivery');
        setTrackingNumber(shipment.tracking_number || '');
      }
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load order');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchOrder();
  }, [id, fetchOrder]);

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return;
    try {
      setUpdatingStatus(true);
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update status');

      setOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    try {
      setShipmentSaving(true);
      const res = await fetch('/api/admin/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: order.id,
          carrier: carrier.trim() || null,
          tracking_number: trackingNumber.trim() || null,
          status: 'in_transit',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update shipment');

      alert('Shipment tracking saved successfully!');
      fetchOrder();
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setShipmentSaving(false);
    }
  };

  const handleCopyFullAddress = () => {
    if (!order?.customer) return;
    const c = order.customer;
    const text = `${c.name}\nPhone: ${c.phone}\n${c.address || ''}\n${c.city || ''}, ${c.state || ''} - ${c.pincode || ''}`;
    navigator.clipboard.writeText(text);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 2000);
  };

  const getTrackingUrl = (carrierName: string, awb: string) => {
    const c = carrierName.toLowerCase();
    if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${awb}`;
    if (c.includes('bluedart')) return `https://www.bluedart.com/tracking?trackNumber=${awb}`;
    if (c.includes('dtdc')) return `https://www.dtdc.in/tracking/tracking_results.asp?trno=${awb}`;
    if (c.includes('xpressbees')) return `https://www.xpressbees.com/track?awb=${awb}`;
    if (c.includes('shadowfax')) return `https://tracker.shadowfax.in/#/track?orderId=${awb}`;
    return `https://shiprocket.co/tracking/${awb}`;
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500 mb-2" />
        <h2 className="text-lg font-bold text-rose-800">Order Not Found</h2>
        <p className="mt-1 text-sm text-rose-600">{error || 'Could not find order'}</p>
        <Link
          href="/admin/orders"
          className="mt-4 inline-block rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/orders"
            className="rounded-xl border border-vigo-gray-200 p-2 text-vigo-gray-600 hover:bg-vigo-gray-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">
              Order #{order.id.slice(0, 8)}
            </h1>
            <p className="text-xs text-vigo-gray-500">
              Placed on {new Date(order.created_at).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Action buttons & Status Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {order.customer?.phone && (
            <a
              href={`https://wa.me/91${order.customer.phone.replace(/\D/g, '').replace(/^91/, '')}?text=${encodeURIComponent(
                `Hi ${order.customer.name || 'Customer'}! Regarding your VIGO STORE Order #${order.id.slice(0, 8)}:`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
              <span>WhatsApp Customer</span>
            </a>
          )}

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-300 bg-white px-3 py-2 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 transition-colors shadow-sm"
          >
            <Printer className="h-3.5 w-3.5 text-vigo-gray-500" />
            <span>Print Packing Slip</span>
          </button>

          <button
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 hover:border-rose-300 transition-colors shadow-sm"
            title="Permanently delete this order"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
            )}
            <span>Delete Order</span>
          </button>

          <div className="flex items-center gap-1.5 pl-2 border-l border-vigo-gray-200">
            <span className="text-xs font-semibold uppercase text-vigo-gray-500">
              Status:
            </span>
            <select
              disabled={updatingStatus}
              value={order.status}
              onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
              className="rounded-xl border border-vigo-gray-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.toUpperCase()}
                </option>
              ))}
            </select>
            {updatingStatus && <Loader2 className="h-4 w-4 animate-spin text-vigo-blue" />}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: Items and totals */}
        <div className="space-y-6 lg:col-span-2">
          {/* Order Items */}
          <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-vigo-gray-900 mb-4 flex items-center gap-2">
              <Package className="h-5 w-5 text-vigo-blue" />
              <span>Ordered Items ({order.order_items?.length || 0})</span>
            </h2>

            <div className="divide-y divide-vigo-gray-100">
              {order.order_items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3.5">
                  <div>
                    <div className="font-semibold text-vigo-gray-900">
                      {item.product?.name || `Product ID: ${item.product_id}`}
                    </div>
                    <div className="text-xs text-vigo-gray-500">
                      Quantity: <span className="font-semibold">{item.qty}</span> × {formatPrice(item.unit_price)}
                    </div>
                  </div>
                  <div className="text-right font-bold text-vigo-gray-900">
                    {formatPrice(item.total_price)}
                  </div>
                </div>
              ))}
            </div>

            {/* Financials breakdown */}
            <div className="mt-6 border-t border-vigo-gray-100 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-vigo-gray-600">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-vigo-gray-600">
                <span>Standard Delivery</span>
                <span>{order.shipping_fee === 0 ? 'FREE' : formatPrice(order.shipping_fee)}</span>
              </div>
              {order.payment_method?.toLowerCase() === 'cod' && (
                <div className="flex justify-between text-amber-800 font-semibold bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                  <span className="flex items-center gap-1.5">
                    <span>🚚 Cash on Delivery (COD) Fee</span>
                  </span>
                  <span>{formatPrice(Math.max(0, order.total - order.subtotal - order.shipping_fee) || 49)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg text-vigo-gray-900 border-t border-vigo-gray-200 pt-2">
                <span>Total Amount</span>
                <span className="text-vigo-blue">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Shipment Tracking Box */}
          <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
                <Truck className="h-5 w-5 text-vigo-blue" />
                <span>Courier & Live Tracking</span>
              </h2>
              {trackingNumber && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Tracking Active</span>
                </span>
              )}
            </div>

            {/* If tracking number is set, show quick live actions */}
            {trackingNumber && (
              <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">Courier Partner</span>
                    <div className="font-bold text-sm text-vigo-gray-900">{carrier}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">AWB Tracking Number</span>
                    <div className="font-mono font-bold text-sm text-vigo-blue">{trackingNumber}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-blue-200/60">
                  <a
                    href={getTrackingUrl(carrier, trackingNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-vigo-blue px-3 py-1.5 text-xs font-bold text-white hover:bg-vigo-blue-dark shadow-sm transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Track on Courier Site</span>
                  </a>

                  {order.customer?.phone && (
                    <a
                      href={`https://wa.me/91${order.customer.phone.replace(/\D/g, '').replace(/^91/, '')}?text=${encodeURIComponent(
                        `📦 *VIGO STORE DISPATCH UPDATE* 🚚\n\nHello ${order.customer.name || 'Customer'}! Your order *#${order.id.slice(0, 8)}* is on the way!\n\n🚚 *Courier:* ${carrier}\n🔖 *Tracking ID:* *${trackingNumber}*\n\nTrack online: ${getTrackingUrl(carrier, trackingNumber)}\n\nThank you for shopping with VIGO STORE! ✨`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Send Tracking on WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveShipment} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    Courier Partner
                  </label>
                  <select
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  >
                    <option value="Delhivery">Delhivery</option>
                    <option value="Delhivery (Meesho)">Delhivery (Meesho)</option>
                    <option value="BlueDart">BlueDart</option>
                    <option value="DTDC">DTDC</option>
                    <option value="XpressBees">XpressBees</option>
                    <option value="Shadowfax">Shadowfax</option>
                    <option value="India Post Speed Post">India Post Speed Post</option>
                    <option value="Other Courier">Other Courier</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    AWB / Tracking Number
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. DEL123456789"
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2 text-sm font-mono text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={shipmentSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-vigo-blue px-4 py-2 text-sm font-semibold text-white hover:bg-vigo-blue-dark disabled:opacity-50"
                >
                  {shipmentSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Shipment & Tracking</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right column: Customer, Payment, Notes */}
        <div className="space-y-6">
          {/* Customer info */}
          <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
                <User className="h-5 w-5 text-vigo-blue" />
                <span>Customer Details</span>
              </h2>
              <button
                onClick={handleCopyFullAddress}
                title="Copy name, phone and delivery address"
                className="inline-flex items-center gap-1 text-xs font-semibold text-vigo-blue hover:underline"
              >
                {copiedAddr ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedAddr ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>

            <div>
              <div className="font-semibold text-vigo-gray-900">{order.customer?.name}</div>
              <div className="text-sm text-vigo-gray-600 font-mono">+91 {order.customer?.phone}</div>
              {order.customer?.email && (
                <div className="text-sm text-vigo-gray-500">{order.customer.email}</div>
              )}
            </div>

            <div className="border-t border-vigo-gray-100 pt-3">
              <div className="flex items-start gap-2 text-xs font-semibold uppercase text-vigo-gray-500 mb-1">
                <MapPin className="h-4 w-4" />
                <span>Shipping Address</span>
              </div>
              <p className="text-sm text-vigo-gray-700 leading-relaxed whitespace-pre-line">
                {order.customer?.address || 'No street address provided'}
                {order.customer?.city ? `, ${order.customer.city}` : ''}
                {order.customer?.state ? `, ${order.customer.state}` : ''}
                {order.customer?.pincode ? ` - ${order.customer.pincode}` : ''}
              </p>
            </div>
          </div>

          {/* Payment Status */}
          <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-vigo-blue" />
              <span>Payment Details</span>
            </h2>

            <div className="flex items-center justify-between text-sm">
              <span className="text-vigo-gray-600">Method</span>
              <span className="font-bold uppercase text-vigo-gray-900">
                {order.payment_method}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-vigo-gray-600">Payment Status</span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                  order.payment_status === 'paid'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {order.payment_status}
              </span>
            </div>

            {order.payment_method === 'upi' && (
              <div className="text-xs text-vigo-gray-600 pt-2 border-t border-vigo-gray-100 flex items-center justify-between">
                <span>Payment Mode:</span>
                <span className="font-bold text-vigo-blue">Direct UPI Transfer</span>
              </div>
            )}
          </div>

          {/* Order notes */}
          {order.notes && (
            <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
              <h3 className="text-xs font-semibold uppercase text-vigo-gray-500 mb-2">Order Notes</h3>
              <p className="text-sm text-vigo-gray-700 leading-relaxed">{order.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
