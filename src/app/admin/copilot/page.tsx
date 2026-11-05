'use client';

/* ===================================================================
   VIGO STORE — AI Store Commander Studio
   Autonomous Head of E-Commerce Agent (Website & WhatsApp Bot Master)
   Supports NVIDIA NIM API & Groq API
   =================================================================== */

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Send,
  Loader2,
  Bot,
  Package,
  Settings,
  Truck,
  MessageSquare,
  Key,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  RefreshCw,
  Cpu,
  Trash2,
  IndianRupee,
  Link as LinkIcon,
  Image as ImageIcon,
  Zap,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolResults?: any[];
  timestamp: string;
}

export default function AICopilotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `👋 **Welcome to the VIGO STORE AI Commander Studio!**

I am your autonomous e-commerce executive agent. I have direct programmatic read/write access to your website database and the 24/7 WhatsApp AI bot.

Here is what you can tell me to do:
1. 🛍️ **Auto-List Products from Meesho:** Paste any Meesho link, wholesale cost, and retail selling price. I will inspect the link, extract all high-resolution photos and specifications, and add the product to your store. The WhatsApp bot will start offering it to customers within 5 seconds!
2. 🚚 **Update Delivery & Store Fees:** Say *"Change delivery fee to ₹40"* or *"Set free shipping threshold to ₹499"*.
3. 🤖 **Control WhatsApp AI Behavior:** Say *"Tell WhatsApp AI to offer ₹50 instant discount on watches today"* or *"Instruct WhatsApp bot to speak in Malayalam/English"*.
4. 📦 **Manage Orders & Inventory:** Ask *"How many orders are pending?"*, *"Show total revenue"*, or *"Delete order #123"*.

Type your command below or use the quick actions on the left!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Quick Meesho Form State
  const [meeshoUrl, setMeeshoUrl] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [extraImages, setExtraImages] = useState('');
  const [isScraping, setIsScraping] = useState(false);

  // Settings Modal / Provider Config
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState<'nvidia' | 'groq'>('groq');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('openai/gpt-oss-120b');
  const [savedSettings, setSavedSettings] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Load persistent AI settings on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch('/api/settings');
        const json = await res.json();
        if (json.data) {
          if (json.data.admin_ai_provider) setProvider(json.data.admin_ai_provider);
          if (json.data.admin_ai_api_key) setApiKey(json.data.admin_ai_api_key);
          if (json.data.admin_ai_model) {
            let m = json.data.admin_ai_model;
            if (m === 'meta/llama-3.3-70b-instruct' || m === 'meta/llama-3-70b-instruct') {
              m = 'nvidia/llama-3.1-nemotron-70b-instruct';
            }
            setModel(m);
          }
        }
      } catch {
        // Ignore
      }
    }
    loadSettings();
  }, []);

  const handleSaveSettings = async () => {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: {
            admin_ai_provider: provider,
            admin_ai_api_key: apiKey,
            admin_ai_model: model,
          },
        }),
      });
      setSavedSettings(true);
      setTimeout(() => {
        setSavedSettings(false);
        setShowSettings(false);
      }, 1500);
    } catch (err: any) {
      alert('Failed to save settings: ' + err.message);
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText || input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history,
          provider,
          apiKey: apiKey.trim() || undefined,
          model: model.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Agent failed to process command.');
      }

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: json.data?.content || 'Action executed successfully.',
        toolResults: json.data?.toolResults || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `⚠️ **Action Failed:** ${err.message || 'Error executing agent request.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Direct Meesho Quick Ingest
  const handleQuickMeeshoIngest = () => {
    if (!meeshoUrl.trim()) return;
    const priceText = retailPrice.trim() ? ` Price: ₹${retailPrice.trim()}.` : ' Set attractive price.';
    const photosText = extraImages.trim() ? ` Also use these photo URLs: ${extraImages.trim()}.` : '';
    const command = `Please scrape this Meesho product link and add it to the website: ${meeshoUrl.trim()}.${priceText}${photosText}`;
    setMeeshoUrl('');
    setRetailPrice('');
    setExtraImages('');
    handleSend(command);
  };

  return (
    <div className="space-y-6">
      {/* ─── Header ─── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-lg shadow-emerald-500/20">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                AI Store Commander Studio
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Autonomous Head of E-Commerce • Full Website & WhatsApp AI Controller
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
          >
            <Key className="h-4 w-4 text-emerald-600" />
            <span>AI Provider & Key</span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 uppercase">
              {provider}
            </span>
          </button>

          <button
            onClick={() => {
              if (confirm('Clear chat history?')) {
                setMessages([messages[0]]);
              }
            }}
            className="rounded-xl border border-gray-200 bg-white p-2 text-gray-500 hover:text-red-600 dark:border-gray-700 dark:bg-gray-800"
            title="Clear Chat"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ─── Settings Drawer / Modal ─── */}
      {showSettings && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-800">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Cpu className="h-5 w-5 text-emerald-600" />
              <span>AI Provider Configuration</span>
            </div>
            <button
              onClick={() => setShowSettings(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              ✕
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                AI Service Provider
              </label>
              <select
                value={provider}
                onChange={(e) => {
                  const val = e.target.value as 'nvidia' | 'groq';
                  setProvider(val);
                  setModel(val === 'nvidia' ? 'nvidia/llama-3.1-nemotron-70b-instruct' : 'openai/gpt-oss-120b');
                }}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="groq">Groq (Ultra-Fast 120B Model)</option>
                <option value="nvidia">NVIDIA NIM (build.nvidia.com)</option>
              </select>
              <p className="mt-1 text-[11px] text-gray-500">
                {provider === 'nvidia'
                  ? 'Connects to NVIDIA NIM OpenAI-compatible API.'
                  : 'Pre-configured with built-in Groq key.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                Active Model
              </label>
              {provider === 'nvidia' ? (
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                >
                  <option value="nvidia/llama-3.1-nemotron-70b-instruct">nvidia/llama-3.1-nemotron-70b-instruct (Recommended)</option>
                  <option value="meta/llama-3.1-70b-instruct">meta/llama-3.1-70b-instruct</option>
                  <option value="meta/llama-3.1-8b-instruct">meta/llama-3.1-8b-instruct (Fastest)</option>
                  <option value="mistralai/mistral-large-2-instruct">mistralai/mistral-large-2-instruct</option>
                  <option value="deepseek-ai/deepseek-r1">deepseek-ai/deepseek-r1</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="openai/gpt-oss-120b"
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                API Key {provider === 'nvidia' ? '(nvapi-...)' : '(Optional override)'}
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider === 'nvidia' ? 'Paste your NVIDIA API Key' : 'Using default Groq key'}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-3">
            <button
              onClick={handleSaveSettings}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-700"
            >
              {savedSettings ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Saved!</span>
                </>
              ) : (
                <span>Save Configuration</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ─── Main Two-Column Layout ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Quick Action Hub & Meesho Ingest (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* System Status Pill */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Live Link Status
            </h3>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <Database className="h-4 w-4 text-emerald-500" />
                  Website Database (Supabase)
                </span>
                <span className="font-semibold text-emerald-600">CONNECTED</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <MessageSquare className="h-4 w-4 text-emerald-500" />
                  WhatsApp AI Bot (Render)
                </span>
                <span className="font-semibold text-emerald-600">SYNC (5s)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <Zap className="h-4 w-4 text-amber-500" />
                  AI Model Engine
                </span>
                <span className="font-semibold text-gray-900 dark:text-white uppercase truncate max-w-[130px]">
                  {model.split('/').pop()}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Meesho Link Ingestion Box */}
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/50 to-teal-50/30 p-5 shadow-sm dark:border-emerald-950 dark:from-emerald-950/20 dark:to-teal-950/10">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-300">
              <Package className="h-4 w-4 text-emerald-600" />
              <span>Meesho 1-Click Link Ingest</span>
            </div>
            <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-400">
              AI will scrape the link, pull photos, and publish to your store & WhatsApp:
            </p>

            <div className="mt-3 space-y-2.5">
              <div>
                <label className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">Meesho / Store URL</label>
                <div className="mt-1 flex items-center rounded-xl border border-gray-200 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800">
                  <LinkIcon className="h-4 w-4 text-gray-400 mr-2 shrink-0" />
                  <input
                    type="url"
                    value={meeshoUrl}
                    onChange={(e) => setMeeshoUrl(e.target.value)}
                    placeholder="https://www.meesho.com/s/p/..."
                    className="w-full bg-transparent text-xs text-gray-900 placeholder-gray-400 outline-none dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">Selling Price (₹)</label>
                <div className="mt-1 flex items-center rounded-xl border border-gray-200 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800">
                  <IndianRupee className="h-4 w-4 text-gray-400 mr-2 shrink-0" />
                  <input
                    type="number"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="e.g. 299"
                    className="w-full bg-transparent text-xs text-gray-900 placeholder-gray-400 outline-none dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">Extra Photo URLs (Optional)</label>
                <div className="mt-1 flex items-center rounded-xl border border-gray-200 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800">
                  <ImageIcon className="h-4 w-4 text-gray-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={extraImages}
                    onChange={(e) => setExtraImages(e.target.value)}
                    placeholder="Comma separated image links"
                    className="w-full bg-transparent text-xs text-gray-900 placeholder-gray-400 outline-none dark:text-white"
                  />
                </div>
              </div>

              <button
                onClick={handleQuickMeeshoIngest}
                disabled={!meeshoUrl.trim() || loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4" />
                <span>Inspect Link & Publish Product</span>
              </button>
            </div>
          </div>

          {/* Quick Voice / Prompt Shortcuts */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Quick AI Commands
            </h3>
            <div className="mt-3 flex flex-col gap-2 text-xs">
              <button
                onClick={() => handleSend('Change the delivery fee to ₹40')}
                className="text-left rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-gray-700 transition hover:border-emerald-500 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300"
              >
                🚚 <strong>Change delivery fee</strong> to ₹40
              </button>
              <button
                onClick={() => handleSend('Set free shipping threshold to ₹499')}
                className="text-left rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-gray-700 transition hover:border-emerald-500 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300"
              >
                🎁 <strong>Set Free Shipping</strong> above ₹499
              </button>
              <button
                onClick={() => handleSend('Tell the WhatsApp AI bot to offer ₹50 instant discount for any customer who asks today')}
                className="text-left rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-gray-700 transition hover:border-emerald-500 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300"
              >
                🤖 <strong>Instruct WhatsApp AI</strong>: ₹50 discount promo
              </button>
              <button
                onClick={() => handleSend('Show me store metrics, pending orders, and total revenue')}
                className="text-left rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-gray-700 transition hover:border-emerald-500 hover:bg-emerald-50/50 hover:text-emerald-700 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300"
              >
                📊 <strong>Inspect Revenue</strong> & pending shipments
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Chat Timeline & Interactive Execution (8 cols) */}
        <div className="lg:col-span-8 flex flex-col h-[750px] rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden dark:border-gray-700 dark:bg-gray-800">
          {/* Chat Stream */}
          <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow">
                    <Bot className="h-5 w-5" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-5 py-3.5 shadow-sm ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-none'
                      : 'bg-gray-50 text-gray-900 border border-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-bl-none'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed text-[13.5px]">
                    {m.content}
                  </div>

                  {/* Visual Product / Action Cards */}
                  {m.toolResults && m.toolResults.length > 0 && (
                    <div className="mt-3 space-y-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                      {m.toolResults.map((tr, idx) => (
                        <div key={idx} className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                          {tr.tool === 'scrape_and_add_product' && tr.result?.product && (
                            <div className="flex items-center gap-3">
                              {tr.result.product.images?.[0] && (
                                <img
                                  src={tr.result.product.images[0]}
                                  alt={tr.result.product.name}
                                  className="h-14 w-14 rounded-lg object-cover border border-emerald-300"
                                />
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="font-bold truncate">{tr.result.product.name}</div>
                                <div className="text-emerald-700 dark:text-emerald-400">
                                  Price: <strong>₹{tr.result.product.price}</strong>{' '}
                                  {tr.result.product.compare_at_price && (
                                    <span className="line-through text-gray-400">₹{tr.result.product.compare_at_price}</span>
                                  )}
                                </div>
                                <a
                                  href={`/products/${tr.result.product.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline mt-1"
                                >
                                  <span>View on Website</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          )}

                          {tr.tool === 'update_store_setting' && (
                            <div className="flex items-center gap-2">
                              <Settings className="h-4 w-4 text-teal-600 shrink-0" />
                              <span>{tr.result?.message}</span>
                            </div>
                          )}

                          {tr.tool === 'set_whatsapp_bot_directive' && (
                            <div className="flex items-center gap-2">
                              <MessageSquare className="h-4 w-4 text-amber-600 shrink-0" />
                              <span>{tr.result?.message}</span>
                            </div>
                          )}

                          {tr.tool === 'get_store_metrics' && tr.result?.metrics && (
                            <div className="grid grid-cols-2 gap-2 mt-1">
                              <div className="bg-white/80 dark:bg-gray-800 p-2 rounded-lg">
                                <div className="text-gray-500 text-[10px]">Total Sales</div>
                                <div className="font-bold text-sm">₹{tr.result.metrics.total_revenue}</div>
                              </div>
                              <div className="bg-white/80 dark:bg-gray-800 p-2 rounded-lg">
                                <div className="text-gray-500 text-[10px]">Pending Orders</div>
                                <div className="font-bold text-sm">{tr.result.metrics.pending_orders}</div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className={`mt-2 text-[10px] ${m.role === 'user' ? 'text-emerald-100' : 'text-gray-400'}`}>
                    {m.timestamp}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 justify-start items-center">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2.5 rounded-2xl bg-gray-100 px-4 py-3 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>Master AI is inspecting links, executing commands, and syncing WhatsApp AI...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-gray-100 bg-gray-50/70 p-4 dark:border-gray-700 dark:bg-gray-900"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-gray-700 dark:bg-gray-800">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask AI to list Meesho link, change delivery fee, give promo to WhatsApp AI..."
                className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none dark:text-white"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40 shadow-sm"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-gray-400 px-1">
              <span>Full control over Website & WhatsApp 24/7 AI</span>
              <span>Model: {model}</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
