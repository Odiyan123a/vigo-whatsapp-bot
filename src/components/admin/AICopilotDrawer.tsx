'use client';

/* ===================================================================
   AICopilotDrawer — Clean Minimalist Store Assistant Drawer
   =================================================================== */

import { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Loader2,
  Maximize2,
  Bot,
  Package,
  Settings,
  MessageSquare,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolResults?: any[];
}

export default function AICopilotDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        '👋 **Hello Admin.** I am your Store Assistant.\n\nI can update the store and control WhatsApp AI:\n- 🔗 Paste a **Meesho product link** and price to list items.\n- 🚚 Say *"Change delivery fee to ₹40"* or update thresholds.\n- 💬 Say *"Tell WhatsApp AI to offer 10% discount today"*.\n- 📊 Query revenue, stock, or delete test orders.\n\nHow can I help you today?',
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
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
        body: JSON.stringify({ messages: history }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to process request');
      }

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: json.data?.content || 'Action executed successfully.',
        toolResults: json.data?.toolResults || [],
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `⚠️ **Error:** ${err.message || 'Could not execute command. Please try again.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickActions = [
    '🔗 List Meesho product...',
    '🚚 Set delivery fee to ₹40',
    '💬 Tell WhatsApp AI: 10% off',
    '📊 Show store revenue & orders',
  ];

  return (
    <>
      {/* ─── Floating Trigger Button (Bottom Right) ─── */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-gray-950 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:bg-black hover:scale-105 active:scale-95"
        >
          <Bot className="h-4 w-4" />
          <span>Store Assistant</span>
        </button>
      )}

      {/* ─── Floating Drawer Window ─── */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 flex h-[580px] w-96 flex-col overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-2xl transition-all sm:w-[420px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4 text-gray-900">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-950 text-white font-bold text-xs">
                AI
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-tight text-gray-950">
                  Store Assistant
                </h3>
                <div className="flex items-center gap-1.5 text-[10px] text-gray-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                  Website & WhatsApp Synchronized
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <a
                href="/admin/copilot"
                title="Open Studio"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 transition"
              >
                <Maximize2 className="h-4 w-4" />
              </a>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Action Pills */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-gray-100 bg-gray-50/60 px-3 py-2 text-xs">
            {quickActions.map((qa, i) => (
              <button
                key={i}
                onClick={() => handleSend(qa.replace('...', ''))}
                className="whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 transition hover:border-gray-900 hover:text-black shadow-2xs"
              >
                {qa}
              </button>
            ))}
          </div>

          {/* Messages Container */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                    m.role === 'user'
                      ? 'bg-gray-950 text-white rounded-br-none shadow-2xs'
                      : 'bg-gray-50 border border-gray-100 text-gray-800 rounded-bl-none shadow-2xs'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed text-xs">
                    {m.content}
                  </div>

                  {/* Tool execution preview cards */}
                  {m.toolResults && m.toolResults.length > 0 && (
                    <div className="mt-2 space-y-1.5 pt-2 border-t border-gray-200/60">
                      {m.toolResults.map((tr, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 rounded-xl bg-white p-2 text-[11px] text-gray-800 border border-gray-200 shadow-2xs"
                        >
                          {tr.tool === 'scrape_and_add_product' && <Package className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                          {tr.tool === 'update_store_setting' && <Settings className="h-3.5 w-3.5 shrink-0 text-gray-700" />}
                          {tr.tool === 'set_whatsapp_bot_directive' && <MessageSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                          <span className="truncate font-medium">{tr.result?.message || 'Action executed'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-none bg-gray-50 border border-gray-100 px-3.5 py-2.5 text-gray-500 shadow-2xs">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-900" />
                  <span className="text-[11px]">Processing command...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-gray-100 p-3 bg-white"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50/50 px-3 py-1.5 focus-within:border-gray-950 focus-within:bg-white transition">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste Meesho link, change fee, ask question..."
                className="flex-1 bg-transparent text-xs text-gray-900 placeholder:text-gray-400 outline-none"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-7 w-7 items-center justify-center rounded-xl bg-gray-950 text-white transition hover:bg-black disabled:opacity-40"
              >
                <Send className="h-3 w-3" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
