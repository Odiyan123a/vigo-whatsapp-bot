/* ===================================================================
   VIGO STORE — Master AI Commander Engine
   Autonomous agent with function calling for Website & WhatsApp Bot.
   Supports NVIDIA NIM API & Groq API (OpenAI-compatible).
   =================================================================== */

import { createAdminClient } from '@/lib/supabase/admin';
import { scrapeProductDetails } from '@/lib/scraper';
import { slugify } from '@/lib/utils';

export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  tool_call_id?: string;
  tool_calls?: any[];
}

export interface CommanderConfig {
  provider?: 'nvidia' | 'groq' | 'custom';
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

// Default Fallback Keys & Endpoints
const DEFAULT_GROQ_KEY =
  process.env.GROQ_API_KEY || '***REMOVED_GROQ_KEY***';

export const COMMANDER_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'scrape_and_add_product',
      description:
        'Scrapes a Meesho, Amazon, or e-commerce URL and creates a new product in the store database. Images, title, and specs are automatically extracted and merged with user-specified price or extra photos.',
      parameters: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'The product URL (e.g. https://www.meesho.com/... or other store link)',
          },
          name: {
            type: 'string',
            description: 'Optional custom product name override. If omitted, uses scraped title.',
          },
          price: {
            type: 'number',
            description: 'Selling retail price in INR (e.g. 299). Always ask or set appropriately.',
          },
          compare_at_price: {
            type: 'number',
            description: 'Original strike-through MRP in INR (e.g. 799).',
          },
          description: {
            type: 'string',
            description: 'Optional engaging sales copy with bullet points and emojis.',
          },
          images: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of photo URLs provided by the user or to add alongside scraped images.',
          },
          stock_qty: {
            type: 'number',
            description: 'Initial stock inventory (default 50).',
          },
          category_name: {
            type: 'string',
            description: 'Category name (e.g. Sunglasses, Electronics, Fashion).',
          },
        },
        required: ['price'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_store_settings',
      description: 'Retrieves current live store settings (shipping fee, free shipping threshold, store name, UPI ID, UPI name, active WhatsApp bot directive).',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_store_setting',
      description:
        'Updates store settings, such as shipping fees, free shipping threshold, store name, or UPI payment details. WhatsApp AI automatically syncs this setting in under 5 seconds!',
      parameters: {
        type: 'object',
        properties: {
          key: {
            type: 'string',
            enum: ['shipping_fee', 'free_shipping_threshold', 'store_name', 'upi_id', 'upi_name'],
            description: 'The setting key to modify.',
          },
          value: {
            type: 'string',
            description: 'The new value for this setting (e.g. "40", "499", "***REMOVED_UPI_ID***").',
          },
        },
        required: ['key', 'value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_whatsapp_bot_directive',
      description:
        'Sends direct orders and instructions to the 24/7 WhatsApp AI bot. You can command it to run discounts (e.g. "Give 10% off today"), change tone/language, or prioritize specific products. WhatsApp AI will obey this directive immediately.',
      parameters: {
        type: 'object',
        properties: {
          directive: {
            type: 'string',
            description: 'The exact instruction or promotional rule for WhatsApp AI to obey.',
          },
        },
        required: ['directive'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_store_metrics',
      description: 'Returns real-time store metrics: total sales, order count, pending shipments, and active products.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'manage_products',
      description: 'List existing products, update product pricing or stock, or delete a product.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'update', 'delete'],
            description: 'The action to perform.',
          },
          product_id: {
            type: 'string',
            description: 'Product UUID (required for update or delete).',
          },
          search: {
            type: 'string',
            description: 'Search term for listing products.',
          },
          price: {
            type: 'number',
            description: 'New price if updating.',
          },
          is_active: {
            type: 'boolean',
            description: 'Set product active or hidden.',
          },
        },
        required: ['action'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'manage_orders',
      description: 'Inspect orders, update order status, or delete orders.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'update_status', 'delete', 'clear_all'],
            description: 'Action to execute.',
          },
          order_id: {
            type: 'string',
            description: 'Specific order UUID.',
          },
          status: {
            type: 'string',
            enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
            description: 'New status for update_status.',
          },
        },
        required: ['action'],
      },
    },
  },
];

export const SYSTEM_PROMPT = `You are the VIGO STORE Master AI Commander & Head of E-Commerce Operations.
You hold full autonomous administrative control over the entire VIGO STORE platform:
1. Website Catalog & Products (Create, Update, Delete, Scrape from Meesho/Amazon/Flipkart)
2. WhatsApp 24/7 AI Bot (You are its commander — it obeys your directives and pricing)
3. Orders & Shipments Management
4. Store Settings & Logistics Fees (Delivery fee, Free delivery threshold, UPI IDs)

CAPABILITIES & WORKFLOW:
- When the user gives you a Meesho (or other store) link, inspect the link with scrape_and_add_product, incorporate any photos or prices given, and publish it to the database immediately. The WhatsApp AI will start selling it within 5 seconds!
- When asked to change fees (e.g. "change delivery fee to 40"), call update_store_setting with key="shipping_fee" and value="40".
- When asked to tell the WhatsApp AI something or run a promo (e.g. "tell whatsapp bot to give 10% off"), call set_whatsapp_bot_directive.
- Always be helpful, confident, proactive, and concise. Format responses cleanly with emojis and markdown bolding.`;

/**
 * Execute tool calls generated by the AI
 */
export async function executeToolCall(name: string, args: any) {
  const admin = createAdminClient();

  switch (name) {
    case 'scrape_and_add_product': {
      let scraped = {
        name: args.name || 'New Product',
        description: args.description || '',
        price: args.price,
        compare_at_price: args.compare_at_price || null,
        images: args.images || [],
        attributes: {} as Record<string, string>,
      };

      if (args.url) {
        try {
          const res = await scrapeProductDetails(args.url);
          scraped.name = args.name || res.name || scraped.name;
          scraped.description = args.description || res.description || scraped.description;
          if (!scraped.compare_at_price && res.price && res.price > args.price) {
            scraped.compare_at_price = res.price;
          }
          const combinedImages = Array.from(new Set([...(args.images || []), ...res.images])).filter(Boolean);
          if (combinedImages.length > 0) {
            scraped.images = combinedImages;
          }
          scraped.attributes = res.attributes || {};
        } catch (e: any) {
          console.warn('[AI COMMANDER] Scrape warning:', e.message);
        }
      }

      // Fallback placeholder image if none found
      if (!scraped.images || scraped.images.length === 0) {
        scraped.images = ['https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&auto=format&fit=crop&q=80'];
      }

      // Fallback compare MRP (typically 1.8x retail for psychological discount)
      const retailPrice = args.price ? Number(args.price) : (scraped.price ? Math.round(scraped.price * 1.4) : 299);
      const comparePrice = args.compare_at_price ? Number(args.compare_at_price) : (scraped.compare_at_price ? Number(scraped.compare_at_price) : Math.round(retailPrice * 1.8));
      const slug = slugify(scraped.name) + '-' + Math.random().toString(36).slice(2, 6);

      const meeshoId = scraped.attributes?.['Meesho Product Code'] || (args.url ? args.url.split('/').pop()?.split('?')[0] : null);

      const productPayload = {
        name: scraped.name,
        slug,
        description: scraped.description || `Premium ${scraped.name}. Sourced with high quality standards. Guaranteed fast shipping by VIGO STORE.`,
        price: retailPrice,
        compare_at_price: comparePrice,
        images: scraped.images,
        stock_qty: args.stock_qty || 50,
        is_active: true,
        meesho_product_id: meeshoId,
      };

      const { data: created, error } = await admin
        .from('products')
        .insert(productPayload)
        .select('*')
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      return {
        success: true,
        message: `🎉 Successfully listed "${created.name}" for ₹${created.price} (MRP: ₹${created.compare_at_price})! WhatsApp AI is now ready to sell it with ${created.images.length} photos.`,
        product: created,
      };
    }

    case 'get_store_settings': {
      const { data, error } = await admin
        .from('store_settings')
        .select('key, value');

      if (error) return { success: false, error: error.message };

      const settingsMap: Record<string, string> = {};
      (data || []).forEach((row: any) => {
        if (row.key) settingsMap[row.key] = row.value;
      });

      return {
        success: true,
        settings: {
          store_name: settingsMap.store_name || 'Vigo Store',
          shipping_fee: settingsMap.shipping_fee || '20',
          free_shipping_threshold: settingsMap.free_shipping_threshold || '999',
          upi_id: settingsMap.upi_id || '***REMOVED_UPI_ID***',
          upi_name: settingsMap.upi_name || '***REMOVED_MERCHANT_NAME***',
          whatsapp_bot_directive: settingsMap.whatsapp_bot_directive || 'None'
        }
      };
    }

    case 'update_store_setting': {
      let { key, value } = args;
      if (key === 'delivery_fee' || key === 'shipping' || key === 'delivery') key = 'shipping_fee';
      if (key === 'free_shipping' || key === 'threshold') key = 'free_shipping_threshold';
      if (key === 'upi' || key === 'merchant_upi') key = 'upi_id';

      const { error } = await admin
        .from('store_settings')
        .upsert({ key, value: String(value), updated_at: new Date().toISOString() }, { onConflict: 'key' });

      if (error) return { success: false, error: error.message };

      return {
        success: true,
        message: `✅ Setting "${key}" successfully updated to "${value}". WhatsApp AI bot & website synced!`,
        setting: { key, value },
      };
    }

    case 'set_whatsapp_bot_directive': {
      const { directive } = args;
      const { error } = await admin.from('store_settings').upsert(
        {
          key: 'whatsapp_bot_directive',
          value: directive,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );

      if (error) return { success: false, error: error.message };

      return {
        success: true,
        message: `📢 WhatsApp AI Directive broadcasted! All incoming WhatsApp conversations will strictly adhere to: "${directive}".`,
        directive,
      };
    }

    case 'get_store_metrics': {
      const [ordersRes, productsRes] = await Promise.all([
        admin.from('orders').select('id, total, status, created_at'),
        admin.from('products').select('id', { count: 'exact' }),
      ]);

      const orders = ordersRes.data || [];
      const totalRevenue = orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

      const pendingOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed').length;

      return {
        success: true,
        metrics: {
          total_orders: orders.length,
          pending_orders: pendingOrders,
          total_revenue: Math.round(totalRevenue),
          active_products: productsRes.count || 0,
        },
      };
    }

    case 'manage_products': {
      const { action, product_id, search, price, is_active } = args;

      if (action === 'list') {
        let query = admin.from('products').select('id, name, price, stock_qty, is_active').order('created_at', { ascending: false }).limit(10);
        if (search) query = query.ilike('name', `%${search}%`);
        const { data } = await query;
        return { success: true, products: data };
      }

      if (action === 'update') {
        const updateData: any = {};
        if (price !== undefined) updateData.price = price;
        if (is_active !== undefined) updateData.is_active = is_active;
        const { data, error } = await admin.from('products').update(updateData).eq('id', product_id).select().single();
        if (error) return { success: false, error: error.message };
        return { success: true, message: `Product "${data.name}" updated successfully!`, product: data };
      }

      if (action === 'delete') {
        const { error } = await admin.from('products').delete().eq('id', product_id);
        if (error) return { success: false, error: error.message };
        return { success: true, message: `Product deleted from catalog.` };
      }

      return { success: false, error: 'Unknown action' };
    }

    case 'manage_orders': {
      const { action, order_id, status } = args;

      if (action === 'list') {
        const { data } = await admin.from('orders').select('id, customer_name, total, status, created_at').order('created_at', { ascending: false }).limit(10);
        return { success: true, orders: data };
      }

      if (action === 'update_status') {
        const { data, error } = await admin.from('orders').update({ status }).eq('id', order_id).select().single();
        if (error) return { success: false, error: error.message };
        return { success: true, message: `Order #${order_id.slice(0, 8)} status updated to "${status}".`, order: data };
      }

      if (action === 'delete') {
        const { error } = await admin.from('orders').delete().eq('id', order_id);
        if (error) return { success: false, error: error.message };
        return { success: true, message: `Order #${order_id.slice(0, 8)} deleted.` };
      }

      if (action === 'clear_all') {
        const { error } = await admin.from('orders').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (error) return { success: false, error: error.message };
        return { success: true, message: `All orders have been cleared.` };
      }

      return { success: false, error: 'Unknown action' };
    }

    default:
      return { success: false, error: `Tool ${name} not implemented.` };
  }
}

/**
 * Main AI Agent Run Loop
 */
export async function runCommanderAgent(messages: Message[], config: CommanderConfig = {}) {
  // Resolve Provider & Key
  const isNvidia = config.provider === 'nvidia' || (config.apiKey && config.apiKey.startsWith('nvapi-'));
  const apiKey = config.apiKey || (isNvidia ? '' : DEFAULT_GROQ_KEY);

  let endpoint = 'https://api.groq.com/openai/v1/chat/completions';
  let model = config.model;

  if (isNvidia) {
    endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
    // Automatically replace deprecated / EOL models with active flagship models
    if (!model || model === 'meta/llama-3.3-70b-instruct' || model === 'meta/llama-3-70b-instruct') {
      model = 'nvidia/llama-3.1-nemotron-70b-instruct';
    }
  } else {
    if (!model || model === 'llama-3.3-70b-versatile') {
      model = 'openai/gpt-oss-120b';
    }
  }

  const conversation: any[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...messages.map((m) => ({
      role: m.role,
      content: m.content || '',
      ...(m.tool_call_id ? { tool_call_id: m.tool_call_id } : {}),
      ...(m.name ? { name: m.name } : {}),
      ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}),
    })),
  ];

  // 1. Initial LLM Call with Tools (with automatic fallback if a model is deprecated)
  let res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: conversation,
      tools: COMMANDER_TOOLS,
      tool_choice: 'auto',
      temperature: 0.4,
      max_tokens: 1024,
    }),
  });

  // If NVIDIA returned 410 Gone (model EOL) or 404 Not Found, retry with alternative flagship models
  if (!res.ok && isNvidia && (res.status === 410 || res.status === 404)) {
    const fallbackModels = [
      'nvidia/llama-3.1-nemotron-70b-instruct',
      'meta/llama-3.1-70b-instruct',
      'meta/llama-3.1-8b-instruct',
      'mistralai/mistral-large-2-instruct',
    ];

    for (const fbModel of fallbackModels) {
      if (fbModel === model) continue;
      console.log(`[NVIDIA FALLBACK] Model "${model}" returned ${res.status}. Retrying with active model "${fbModel}"...`);
      model = fbModel;

      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: conversation,
          tools: COMMANDER_TOOLS,
          tool_choice: 'auto',
          temperature: 0.4,
          max_tokens: 1024,
        }),
      });

      if (res.ok) break;
    }
  }

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`AI Provider API Error (${res.status}): ${errorText.slice(0, 200)}`);
  }

  const data = await res.json();
  const choice = data.choices?.[0];
  const message = choice?.message;

  if (!message) {
    return { content: 'I am ready to help, but received an empty response. How can I assist with your store?', toolResults: [] };
  }

  // 2. If no tool calls, return conversational reply directly
  if (!message.tool_calls || message.tool_calls.length === 0) {
    return {
      content: message.content || '',
      toolResults: [],
    };
  }

  // 3. Execute Tool Calls
  const toolResults: any[] = [];
  conversation.push(message);

  for (const tc of message.tool_calls) {
    const fnName = tc.function.name;
    let fnArgs = {};
    try {
      fnArgs = JSON.parse(tc.function.arguments);
    } catch {
      fnArgs = {};
    }

    console.log(`🤖 [AI COMMANDER EXEC]: Calling tool "${fnName}" with args:`, fnArgs);
    const result = await executeToolCall(fnName, fnArgs);
    toolResults.push({ tool: fnName, args: fnArgs, result });

    conversation.push({
      role: 'tool',
      tool_call_id: tc.id,
      name: fnName,
      content: JSON.stringify(result),
    });
  }

  // 4. Second LLM Call to synthesize final friendly response
  const secondRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: conversation,
      temperature: 0.4,
      max_tokens: 800,
    }),
  });

  if (!secondRes.ok) {
    return {
      content: toolResults.map((t) => t.result.message || JSON.stringify(t.result)).join('\n\n'),
      toolResults,
    };
  }

  const secondData = await secondRes.json();
  const finalReply = secondData.choices?.[0]?.message?.content || toolResults[0]?.result?.message;

  return {
    content: finalReply,
    toolResults,
  };
}
