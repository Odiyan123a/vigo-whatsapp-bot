'use client';

/* ===================================================================
   Admin — WhatsApp AI Bot Hub & Human Takeover Manager
   Features:
   - Live WhatsApp Bridge Status (+91 ***REMOVED_PHONE_NUMBER***)
   - Human Handover / Manual Mode: Disable/Enable AI per customer phone
   - Quick Manual Takeover input & Active Handover list
   - 1-Click WhatsApp direct chat link
   - AI Simulation & Lnk.Bio link generator
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Bot,
  Send,
  Loader2,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldCheck,
  Phone,
  Sparkles,
  Zap,
  RefreshCw,
  UserCheck,
  UserX,
  Radio,
  AlertCircle,
  Headphones,
} from 'lucide-react';
import type { Customer } from '@/types';

interface SimulatorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function AdminWhatsAppPage() {
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  // Handover / Manual Mode State
  const [disabledPhones, setDisabledPhones] = useState<string[]>([]);
  const [loadingHandover, setLoadingHandover] = useState(true);
  const [takeoverPhoneInput, setTakeoverPhoneInput] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);
  const [handoverSuccessMsg, setHandoverSuccessMsg] = useState<string | null>(null);

  // Simulator State
  const [inputMessage, setInputMessage] = useState(
    'Can you send me a picture of the watch and what is the UPI ID?'
  );
  const [chatLog, setChatLog] = useState<SimulatorMessage[]>([
    {
      role: 'assistant',
      content:
        '👋 Welcome to VIGO STORE! I am VIGO AI. How can I help you today? We have Watches, TWS Earbuds, Sunglasses, and Sunset Lamps in stock! 🛍️',
    },
  ]);
  const [simulating, setSimulating] = useState(false);

  // Recent WhatsApp Customers
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  // Link generator
  const [customPhone, setCustomPhone] = useState('***REMOVED_PHONE_NUMBER***');
  const [customProduct, setCustomProduct] = useState('Ultra Wireless Bluetooth Earbuds TWS');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copiedGenLink, setCopiedGenLink] = useState(false);

  // Fetch Handover Settings
  const fetchHandover = useCallback(async () => {
    try {
      setLoadingHandover(true);
      const res = await fetch('/api/admin/whatsapp/handover', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && json.data) {
        setDisabledPhones(json.data.disabled_phones || []);
      }
    } catch (err) {
      console.error('Failed to load handover phones:', err);
    } finally {
      setLoadingHandover(false);
    }
  }, []);

  // Fetch Customers
  const fetchCustomers = useCallback(async () => {
    try {
      setLoadingCustomers(true);
      const res = await fetch('/api/customers');
      const json = await res.json();
      setCustomers(json.data?.slice(0, 10) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingCustomers(false);
    }
  }, []);

  useEffect(() => {
    fetchHandover();
    fetchCustomers();
  }, [fetchHandover, fetchCustomers]);

  useEffect(() => {
    const text = encodeURIComponent(
      `Hi VIGO STORE! I'd like to order:\n🛍️ *${customProduct}*\n\nPlease share payment details.`
    );
    setGeneratedLink(`https://wa.me/${customPhone.replace(/\D/g, '')}?text=${text}`);
  }, [customPhone, customProduct]);

  // Toggle Handover for a specific phone number
  const handleToggleAi = async (phone: string, shouldDisable: boolean) => {
    try {
      setSavingHandover(true);
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const res = await fetch('/api/admin/whatsapp/handover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          ai_disabled: shouldDisable,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update handover mode');

      setDisabledPhones(json.data.disabled_phones || []);
      setHandoverSuccessMsg(
        shouldDisable
          ? `✓ AI paused for +91 ${cleanPhone}. Switched to Human Takeover!`
          : `✓ AI auto-reply resumed for +91 ${cleanPhone}!`
      );
      setTimeout(() => setHandoverSuccessMsg(null), 4000);
      setTakeoverPhoneInput('');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingHandover(false);
    }
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || simulating) return;

    const userText = inputMessage.trim();
    setInputMessage('');

    const newLog: SimulatorMessage[] = [
      ...chatLog,
      { role: 'user', content: userText },
    ];
    setChatLog(newLog);
    setSimulating(true);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: userText }],
        }),
      });

      const json = await res.json();
      const reply =
        json.data?.content ||
        json.data?.message ||
        'Order request received. Please provide delivery pincode and address.';
      setChatLog([...newLog, { role: 'assistant', content: reply }]);
    } catch {
      setChatLog([
        ...newLog,
        {
          role: 'assistant',
          content:
            '⚡ [Simulation]: Sure! Here is the official photo of the watch. Price is ₹499 with free delivery on orders above ₹999. UPI ID: ***REMOVED_UPI_ID***.',
        },
      ]);
    } finally {
      setSimulating(false);
    }
  };

  const copyToClipboard = (text: string, setter: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">
            WhatsApp AI Hub & Human Takeover
          </h1>
          <p className="text-sm text-vigo-gray-500">
            Manage your VIGO AI sales bot, toggle manual chat takeover for specific customers, and track live WhatsApp orders.
          </p>
        </div>

        {/* Live Bot Status Badge */}
        <div className="flex items-center gap-2">
          <a
            href="https://vigo-whatsapp-bot.onrender.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 shadow-sm hover:bg-emerald-100 transition"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Bot Live (+91 ***REMOVED_PHONE_NUMBER***)</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* ─── 24/7 UPTIME & SESSION PERSISTENCE CONTROLS ─── */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-950 text-white font-bold">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                24/7 WhatsApp AI Gateway & Cloud Session Sync
              </h2>
              <p className="text-xs text-gray-500">
                Your WhatsApp credentials are auto-synced to Supabase so you don&apos;t have to re-scan on server restarts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://vigo-whatsapp-bot.onrender.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-black transition"
            >
              <span>Open WhatsApp QR / Status Screen</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 text-xs">
          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
            <div className="font-semibold text-gray-500 uppercase text-[10px]">Cloud Session Sync</div>
            <div className="mt-1 font-bold text-emerald-700 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              <span>Real-Time Supabase Sync</span>
            </div>
            <div className="mt-0.5 text-[11px] text-gray-400">All session keys auto-saved to cloud</div>
          </div>

          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
            <div className="font-semibold text-gray-500 uppercase text-[10px]">Anti-Sleep Keepalive</div>
            <div className="mt-1 font-bold text-gray-900 flex items-center gap-1.5">
              <RefreshCw className="h-4 w-4 text-gray-700" />
              <span>Active Cloud Pinger</span>
            </div>
            <div className="mt-0.5 text-[11px] text-gray-400">Pings Render gateway every 5m</div>
          </div>

          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
            <div className="font-semibold text-gray-500 uppercase text-[10px]">Zero-Downtime Option</div>
            <div className="mt-1 font-bold text-gray-900 flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-amber-500" />
              <span>Run Locally: start-bot.bat</span>
            </div>
            <div className="mt-0.5 text-[11px] text-gray-400">Double-click on PC to run 24/7</div>
          </div>
        </div>
      </div>

      {handoverSuccessMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{handoverSuccessMsg}</span>
        </div>
      )}

      {/* ─── HUMAN TAKEOVER / MANUAL MODE SECTION ─── */}
      <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white p-6 shadow-sm space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-indigo-600 p-2 text-white">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-vigo-gray-900">
                Human Takeover (Manual Mode) Control
              </h2>
              <p className="text-xs text-vigo-gray-600">
                Turn OFF AI auto-replies for any customer who wants to talk to a real person. You can chat with them directly on WhatsApp!
              </p>
            </div>
          </div>

          <button
            onClick={fetchHandover}
            disabled={loadingHandover}
            className="inline-flex items-center gap-1.5 rounded-xl border border-vigo-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-50 shadow-sm"
          >
            <RefreshCw className={`h-3 w-3 ${loadingHandover ? 'animate-spin text-vigo-blue' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* Quick Add Phone to Takeover */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-indigo-100 shadow-sm">
          <div className="relative flex-1 w-full">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vigo-gray-400" />
            <input
              type="text"
              placeholder="Enter 10-digit customer phone number (e.g. 9544987275)..."
              value={takeoverPhoneInput}
              onChange={(e) => setTakeoverPhoneInput(e.target.value)}
              className="w-full rounded-xl border border-vigo-gray-200 bg-vigo-gray-50 py-2.5 pl-10 pr-4 text-sm text-vigo-gray-900 placeholder:text-vigo-gray-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <button
            onClick={() => handleToggleAi(takeoverPhoneInput, true)}
            disabled={savingHandover || !takeoverPhoneInput.trim()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700 shadow-sm transition-colors disabled:opacity-50"
          >
            <UserX className="h-4 w-4" />
            <span>Switch to Manual Mode (Turn AI OFF)</span>
          </button>
        </div>

        {/* List of currently paused chats (Human Agent Mode) */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-vigo-gray-600 mb-3 flex items-center gap-1.5">
            <span>Currently Paused Chats (Human Takeover Active):</span>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              {disabledPhones.length}
            </span>
          </h3>

          {disabledPhones.length === 0 ? (
            <div className="rounded-xl border border-dashed border-vigo-gray-300 bg-white p-6 text-center text-xs text-vigo-gray-500">
              No manual takeovers active. The VIGO AI Bot is currently answering all customer chats automatically! 🤖✨
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {disabledPhones.map((phone) => {
                const customer = customers.find((c) => c.phone.includes(phone));
                const waUrl = `https://wa.me/91${phone}`;

                return (
                  <div
                    key={phone}
                    className="flex flex-col justify-between rounded-xl border-2 border-rose-200 bg-white p-4 shadow-sm space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                          Manual Mode (AI Paused)
                        </span>
                      </div>
                      <div className="mt-2 font-mono text-sm font-bold text-vigo-gray-900">
                        +91 {phone}
                      </div>
                      <div className="text-xs text-vigo-gray-500">
                        {customer?.name ? customer.name : 'Customer'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-vigo-gray-100">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Chat on WA</span>
                      </a>
                      <button
                        onClick={() => handleToggleAi(phone, false)}
                        disabled={savingHandover}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-vigo-gray-200 bg-vigo-gray-50 px-3 py-1.5 text-xs font-semibold text-vigo-gray-700 hover:bg-vigo-gray-100"
                        title="Resume AI for this chat"
                      >
                        <Bot className="h-3.5 w-3.5 text-indigo-600" />
                        <span>Resume AI</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── CUSTOMER DIRECTORY WITH 1-CLICK AI TOGGLE ─── */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
              <Bot className="h-5 w-5 text-vigo-blue" />
              <span>Customer Chat AI Controls</span>
            </h2>
            <p className="text-xs text-vigo-gray-500">
              Toggle automated AI replies on or off for your recent customers with 1 click.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-vigo-gray-100 text-sm">
            <thead className="bg-vigo-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-vigo-gray-700">Customer</th>
                <th className="px-4 py-3 text-left font-semibold text-vigo-gray-700">Phone</th>
                <th className="px-4 py-3 text-left font-semibold text-vigo-gray-700">City / State</th>
                <th className="px-4 py-3 text-left font-semibold text-vigo-gray-700">AI Mode</th>
                <th className="px-4 py-3 text-right font-semibold text-vigo-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vigo-gray-100">
              {customers.map((c) => {
                const clean = c.phone.replace(/\D/g, '').slice(-10);
                const isManual = disabledPhones.includes(clean);
                const waUrl = `https://wa.me/91${clean}`;

                return (
                  <tr key={c.id} className="hover:bg-vigo-gray-50/50">
                    <td className="px-4 py-3 font-medium text-vigo-gray-900">{c.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-vigo-gray-600">+91 {clean}</td>
                    <td className="px-4 py-3 text-xs text-vigo-gray-500">
                      {c.city ? `${c.city}, ${c.state || ''}` : 'Location pending'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isManual
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isManual ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                        />
                        {isManual ? 'Human Agent (AI OFF)' : 'AI Auto-Reply (ON)'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                          title="Open WhatsApp Chat"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </a>

                        {isManual ? (
                          <button
                            onClick={() => handleToggleAi(clean, false)}
                            disabled={savingHandover}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                          >
                            Turn ON AI
                          </button>
                        ) : (
                          <button
                            onClick={() => handleToggleAi(clean, true)}
                            disabled={savingHandover}
                            className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100 border border-rose-200"
                          >
                            Switch to Manual
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── SIMULATOR & LNK.BIO ─── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Lnk.Bio Order Link Generator */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              <span>Lnk.Bio WhatsApp Link Builder</span>
            </h2>
            <a
              href="https://lnk.bio/VigoStores"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-vigo-blue hover:underline"
            >
              <span>View Storefront</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase text-vigo-gray-500 mb-1">
                Product Name
              </label>
              <input
                type="text"
                value={customProduct}
                onChange={(e) => setCustomProduct(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-200 bg-white px-3.5 py-2 text-sm text-vigo-gray-800 focus:border-vigo-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-vigo-gray-500 mb-1">
                Generated 1-Click WhatsApp Order Link
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-vigo-gray-200 bg-vigo-gray-50 px-3.5 py-2 font-mono text-xs text-vigo-gray-800">
                <span className="flex-1 truncate">{generatedLink}</span>
                <button
                  onClick={() => copyToClipboard(generatedLink, setCopiedGenLink)}
                  className="rounded p-1 text-vigo-gray-500 hover:text-vigo-gray-900"
                >
                  {copiedGenLink ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* AI Chat Simulator */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-vigo-gray-900 flex items-center gap-2">
            <Bot className="h-5 w-5 text-vigo-blue" />
            <span>AI Response Simulator</span>
          </h2>

          <div className="h-48 overflow-y-auto space-y-2 rounded-xl bg-vigo-gray-50 p-3 text-xs">
            {chatLog.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-xl px-3 py-2 ${
                    m.role === 'user'
                      ? 'bg-vigo-blue text-white'
                      : 'bg-white border border-vigo-gray-200 text-vigo-gray-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSimulate} className="flex gap-2">
            <input
              type="text"
              placeholder="Test a customer question..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              className="flex-1 rounded-xl border border-vigo-gray-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={simulating}
              className="rounded-xl bg-vigo-blue px-4 py-2 text-xs font-bold text-white hover:bg-vigo-blue-dark"
            >
              {simulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
