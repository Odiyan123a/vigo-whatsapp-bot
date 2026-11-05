/* ===================================================================
   VIGO AI — Configurable LLM Assistant
   Supports NVIDIA NIM and OpenAI-compatible providers.
   =================================================================== */

import type { ChatMessage, Product } from '@/types';
import { formatPrice } from '@/lib/utils';

interface LLMResponse {
  content: string;
  tool_calls?: Array<{
    function: { name: string; arguments: string };
  }>;
}

const SYSTEM_PROMPT = `You are VIGO AI, the customer assistant for VIGO STORE — an Indian online store.

RULES:
1. NEVER invent prices, stock quantities, or delivery estimates. Only use data from tool results.
2. Always be helpful, concise, and friendly.
3. Answer in the customer's language (Hindi or English).
4. For orders: collect name, phone, address, city, state, pincode before confirming.
5. Always ask for customer confirmation before placing an order.
6. Quote prices in INR (₹).
7. If you don't know something, say so — don't guess.

You have access to these tools:
- search_products(query): Search for products
- get_product(product_id): Get product details
- check_stock(product_id): Check if a product is in stock
- calculate_total(items, shipping_fee): Calculate order total
- create_order(customer_details, items): Create a pending order (requires confirmation)
- get_order_status(order_id): Check order status
- get_shipping_fee(): Get current shipping fee`;

interface LLMProviderConfig {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
}

function getProviderConfigs(): { primary: LLMProviderConfig; fallback?: LLMProviderConfig } {
  const groqKey = process.env.GROQ_API_KEY || (process.env.LLM_PROVIDER === 'groq' ? process.env.LLM_API_KEY : '');
  const nvidiaKey = process.env.NVIDIA_API_KEY || (process.env.LLM_PROVIDER === 'nvidia' ? process.env.LLM_API_KEY : '');

  const groqConfig: LLMProviderConfig = {
    name: 'Groq (WhatsApp Fast Engine)',
    apiKey: groqKey || '',
    baseUrl: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  };

  const nvidiaConfig: LLMProviderConfig = {
    name: 'NVIDIA NIM (Store Brain & Failover)',
    apiKey: nvidiaKey || '',
    baseUrl: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
    model: process.env.NVIDIA_MODEL || 'nvidia/llama-3.1-nemotron-70b-instruct',
  };

  return {
    primary: groqKey ? groqConfig : nvidiaConfig,
    fallback: groqKey && nvidiaKey ? nvidiaConfig : undefined,
  };
}

async function executeLLMCall(config: LLMProviderConfig, messages: ChatMessage[]): Promise<LLMResponse> {
  if (!config.apiKey) {
    throw new Error(`API key for ${config.name} is not configured`);
  }

  const allMessages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...messages,
  ];

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      messages: allMessages,
      temperature: 0.3,
      max_tokens: 1024,
      tools: getToolDefinitions(),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error(`[${config.name}] LLM API error:`, error);
    throw new Error(`[${config.name}] error: ${response.status}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];

  return {
    content: choice?.message?.content || '',
    tool_calls: choice?.message?.tool_calls,
  };
}

/** Call the configured LLM provider with automatic zero-downtime failover */
export async function callLLM(
  messages: ChatMessage[],
  options?: { preferredProvider?: 'groq' | 'nvidia' }
): Promise<LLMResponse> {
  const { primary, fallback } = getProviderConfigs();
  const active = options?.preferredProvider === 'nvidia' && fallback ? fallback : primary;
  const backup = active === primary ? fallback : primary;

  try {
    return await executeLLMCall(active, messages);
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    if (backup && backup.apiKey) {
      console.warn(`[VIGO AI] ${active.name} failed (${errorMsg}). Auto-failing over to ${backup.name}...`);
      return await executeLLMCall(backup, messages);
    }
    throw err;
  }
}

/** Format product data for the AI context */
export function formatProductContext(products: Product[]): string {
  if (products.length === 0) return 'No products found.';

  return products
    .map(
      (p) =>
        `• ${p.name} — ${formatPrice(p.price)}${
          p.compare_at_price ? ` (was ${formatPrice(p.compare_at_price)})` : ''
        } | Stock: ${p.stock_qty > 0 ? `${p.stock_qty} available` : 'Out of stock'}${
          p.category ? ` | Category: ${p.category.name}` : ''
        }`
    )
    .join('\n');
}

/** Tool definitions for function calling */
function getToolDefinitions() {
  return [
    {
      type: 'function',
      function: {
        name: 'search_products',
        description: 'Search for products by name or keyword',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query' },
          },
          required: ['query'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'get_product',
        description: 'Get full details of a specific product',
        parameters: {
          type: 'object',
          properties: {
            product_id: { type: 'string', description: 'Product UUID' },
          },
          required: ['product_id'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'check_stock',
        description: 'Check if a product is currently in stock',
        parameters: {
          type: 'object',
          properties: {
            product_id: { type: 'string', description: 'Product UUID' },
          },
          required: ['product_id'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'calculate_total',
        description: 'Calculate the total order amount including shipping',
        parameters: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  product_id: { type: 'string' },
                  qty: { type: 'number' },
                },
              },
            },
          },
          required: ['items'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'create_order',
        description: 'Create a pending order after customer confirmation',
        parameters: {
          type: 'object',
          properties: {
            customer_name: { type: 'string' },
            customer_phone: { type: 'string' },
            address: { type: 'string' },
            city: { type: 'string' },
            state: { type: 'string' },
            pincode: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  product_id: { type: 'string' },
                  qty: { type: 'number' },
                },
              },
            },
            payment_method: { type: 'string', enum: ['cod', 'upi'] },
          },
          required: ['customer_name', 'customer_phone', 'address', 'city', 'state', 'pincode', 'items', 'payment_method'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'get_order_status',
        description: 'Get the current status of an order',
        parameters: {
          type: 'object',
          properties: {
            order_id: { type: 'string', description: 'Order UUID' },
          },
          required: ['order_id'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'get_shipping_fee',
        description: 'Get the current shipping fee',
        parameters: { type: 'object', properties: {} },
      },
    },
  ];
}
