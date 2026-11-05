'use client';

/* ===================================================================
   Admin — Store Settings & UPI Configuration Page
   =================================================================== */

import { useState, useEffect } from 'react';
import { Save, Loader2, CheckCircle2, AlertCircle, QrCode } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function AdminSettingsPage() {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [storeName, setStoreName] = useState('VIGO STORE');
  const [shippingFee, setShippingFee] = useState('40');
  const [codFee, setCodFee] = useState('49');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('999');
  const [whatsappNumber, setWhatsappNumber] = useState('***REMOVED_PHONE_NUMBER***');
  const [upiId, setUpiId] = useState('***REMOVED_UPI_ID***');
  const [upiName, setUpiName] = useState('***REMOVED_MERCHANT_NAME***');
  const [upiEnabled, setUpiEnabled] = useState(true);
  const [codEnabled, setCodEnabled] = useState(true);
  const [whatsappBotDirective, setWhatsappBotDirective] = useState('');

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        const res = await fetch('/api/admin/settings', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load settings');

        const data = json.data as { key: string; value: string }[];
        if (data && Array.isArray(data)) {
          const map = Object.fromEntries(data.map((item) => [item.key, item.value]));
          if (map.store_name) setStoreName(map.store_name);
          if (map.shipping_fee) setShippingFee(map.shipping_fee);
          if (map.cod_fee) setCodFee(map.cod_fee);
          if (map.free_shipping_threshold) setFreeShippingThreshold(map.free_shipping_threshold);
          if (map.whatsapp_number || map.support_phone) setWhatsappNumber(map.whatsapp_number || map.support_phone);
          if (map.upi_id || map.merchant_upi_id) setUpiId(map.upi_id || map.merchant_upi_id);
          if (map.upi_name) setUpiName(map.upi_name);
          if (map.upi_enabled !== undefined) setUpiEnabled(map.upi_enabled === 'true');
          if (map.cod_enabled !== undefined) setCodEnabled(map.cod_enabled === 'true');
          if (map.whatsapp_bot_directive) setWhatsappBotDirective(map.whatsapp_bot_directive);
        }
      } catch (err: unknown) {
        console.error('Failed to load settings:', err);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const entries = [
      { key: 'store_name', value: storeName.trim() },
      { key: 'shipping_fee', value: shippingFee.trim() },
      { key: 'cod_fee', value: codFee.trim() },
      { key: 'free_shipping_threshold', value: freeShippingThreshold.trim() },
      { key: 'whatsapp_number', value: whatsappNumber.trim() },
      { key: 'support_phone', value: whatsappNumber.trim() },
      { key: 'upi_id', value: upiId.trim() },
      { key: 'merchant_upi_id', value: upiId.trim() },
      { key: 'upi_name', value: upiName.trim() },
      { key: 'upi_enabled', value: upiEnabled ? 'true' : 'false' },
      { key: 'cod_enabled', value: codEnabled ? 'true' : 'false' },
      { key: 'whatsapp_bot_directive', value: whatsappBotDirective.trim() },
    ];

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entries),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Failed to update settings');
      }
      setMessage({ type: 'success', text: 'Store & UPI settings saved successfully!' });
    } catch (err: unknown) {
      setMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Store & UPI Settings</h1>
        <p className="text-sm text-vigo-gray-500">
          Configure business rules, shipping rates, merchant UPI ID and payment modes.
        </p>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2 rounded-xl p-4 text-sm ${
            message.type === 'success'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Brand & WhatsApp */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-vigo-gray-900">Brand & Support</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                Store Name
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                WhatsApp Business Number (e.g. ***REMOVED_PHONE_NUMBER***)
              </label>
              <input
                type="text"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm font-mono text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* UPI Merchant Configuration */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-vigo-blue" />
            <h2 className="text-base font-bold text-vigo-gray-900">Merchant UPI Account</h2>
          </div>
          <p className="text-xs text-vigo-gray-500">
            Customers will pay directly to this UPI ID via Google Pay, PhonePe, Paytm, CRED or any banking app.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                Merchant UPI ID (VPA) *
              </label>
              <input
                type="text"
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. yourname@oksbi or yourbrand@upi"
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm font-mono text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                UPI Payee / Account Name *
              </label>
              <input
                type="text"
                required
                value={upiName}
                onChange={(e) => setUpiName(e.target.value)}
                placeholder="e.g. VIGO STORE or Your Name"
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Shipping & COD Fees */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-vigo-gray-900">Shipping & Delivery Fees (INR)</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                Standard Shipping Fee (₹)
              </label>
              <input
                type="number"
                required
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                Cash on Delivery (COD) Fee (₹)
              </label>
              <input
                type="number"
                required
                value={codFee}
                onChange={(e) => setCodFee(e.target.value)}
                placeholder="49"
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
              <span className="text-[11px] text-vigo-gray-400 mt-1 block">Extra charge for COD orders (synced live to WhatsApp AI).</span>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                Free Shipping Above Order (₹)
              </label>
              <input
                type="number"
                required
                value={freeShippingThreshold}
                onChange={(e) => setFreeShippingThreshold(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* WhatsApp AI Live Store Directive */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="text-base font-bold text-vigo-gray-900">WhatsApp AI Commander Directive</h2>
          </div>
          <p className="text-xs text-vigo-gray-600">
            Any instructions or rules typed here are <strong>instantly synchronized live</strong> with the WhatsApp AI sales bot. The bot enforces this directive with highest priority in all customer chats!
          </p>
          <textarea
            rows={3}
            value={whatsappBotDirective}
            onChange={(e) => setWhatsappBotDirective(e.target.value)}
            placeholder="e.g. When a customer asks for Cash on Delivery (COD), inform them that a COD fee of ₹49 will be applied to the order. All sunglasses are on flash sale for ₹299 today!"
            className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        {/* Payment Switches */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-vigo-gray-900">Payment Modes</h2>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-vigo-gray-200 cursor-pointer hover:bg-vigo-gray-50 transition-colors">
              <div>
                <div className="font-semibold text-sm text-vigo-gray-900">Direct UPI Payment (GPay, PhonePe, Paytm, BHIM)</div>
                <div className="text-xs text-vigo-gray-500">Dynamic UPI URI, QR code scan & 12-digit UTR verification</div>
              </div>
              <input
                type="checkbox"
                checked={upiEnabled}
                onChange={(e) => setUpiEnabled(e.target.checked)}
                className="h-5 w-5 rounded border-vigo-gray-300 text-vigo-blue focus:ring-vigo-blue"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-vigo-gray-200 cursor-pointer hover:bg-vigo-gray-50 transition-colors">
              <div>
                <div className="font-semibold text-sm text-vigo-gray-900">Cash on Delivery (COD)</div>
                <div className="text-xs text-vigo-gray-500">Allow customers to pay cash when courier delivers the package</div>
              </div>
              <input
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="h-5 w-5 rounded border-vigo-gray-300 text-vigo-blue focus:ring-vigo-blue"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-vigo-blue px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-vigo-blue-dark disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
