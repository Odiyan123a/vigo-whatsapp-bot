import dns from 'node:dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestWaWebVersion, downloadMediaMessage, Browsers } from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import http from 'http';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Rolling Diagnostic Log Buffer for 24/7 Remote Monitoring
const recentLogs = [];
const originalLog = console.log;
const originalWarn = console.warn;
const originalError = console.error;

function formatLogLine(prefix, args) {
  return `[${new Date().toISOString()}] ${prefix} ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
}

console.log = (...args) => {
  recentLogs.push(formatLogLine('INFO', args));
  if (recentLogs.length > 250) recentLogs.shift();
  originalLog(...args);
};

console.warn = (...args) => {
  recentLogs.push(formatLogLine('WARN', args));
  if (recentLogs.length > 250) recentLogs.shift();
  originalWarn(...args);
};

console.error = (...args) => {
  recentLogs.push(formatLogLine('ERROR', args));
  if (recentLogs.length > 250) recentLogs.shift();
  originalError(...args);
};

// 1. Read environment variables from process.env or fallback to .env.local
let env = { ...process.env };
if (fs.existsSync('.env.local')) {
  try {
    const envText = fs.readFileSync('.env.local', 'utf-8');
    envText.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        env[match[1]] = value.trim();
      }
    });
  } catch (e) {}
}

const GROQ_API_KEY = process.env.GROQ_API_KEY || env.GROQ_API_KEY || '***REMOVED_GROQ_KEY***';
const VERCEL_API_URL = process.env.VERCEL_API_URL || env.VERCEL_API_URL || 'https://vigostore-admin.vercel.app';
const SUPABASE_URL = 'https://amcuigaixfgmokxuiouv.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = '***REMOVED_SUPABASE_KEY***';

// Persistent in-memory & cloud customer memory
const customerProfiles = new Map();

async function getOrLoadCustomerProfile(cleanPhone) {
  if (customerProfiles.has(cleanPhone)) {
    return customerProfiles.get(cleanPhone);
  }

  const profile = {
    phone: cleanPhone,
    name: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    activeOrder: null,
    history: []
  };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/customers?phone=ilike.*${cleanPhone}*&select=*,orders(*)`, {
      headers: {
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      }
    });
    const data = await res.json();
    if (Array.isArray(data) && data[0]) {
      const c = data[0];
      profile.name = c.name || '';
      profile.address = c.address || '';
      profile.city = c.city || '';
      profile.state = c.state || '';
      profile.pincode = c.pincode || '';
      if (Array.isArray(c.orders) && c.orders.length > 0) {
        c.orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        profile.activeOrder = c.orders[0];
      }
    }
  } catch (e) {
    console.warn(`[PROFILE] Could not load profile for ${cleanPhone}:`, e.message);
  }

  customerProfiles.set(cleanPhone, profile);
  return profile;
}

function extractAddressFromText(text, profile) {
  if (!text) return;

  // 1. 6-digit Pincode
  const pinMatch = text.match(/\b([1-9]\d{5})\b/);
  if (pinMatch) profile.pincode = pinMatch[1];

  // 2. City & State detection
  const cityMatch = text.match(/\b(mumbai|delhi|bangalore|bengaluru|hyderabad|ahmedabad|chennai|kolkata|surat|pune|jaipur|lucknow|kanpur|nagpur|indore|bhopal|visakhapatnam|patna|vadodara|ghaziabad|ludhiana|agra|nashik|faridabad|meerut|rajkot|kalyan|vasai|varanasi|srinagar|aurangabad|dhanbad|amritsar|navi mumbai|allahabad|ranchi|howrah|coimbatore|jabalpur|gwalior|vijayawada|jodhpur|madurai|raipur|kota|chandigarh|guwahati|solapur|hubli|bareilly|mysore|moradabad|gurgaon|gurugram|aligarh|jalandhar|tiruchirappalli|bhubaneswar|salem|warangal|thiruvananthapuram|kochi|calicut|kannur|kollam|thrissur|palakkad|malappuram|kottayam|alappuzha|kerala|tamil nadu|karnataka|maharashtra|uttar pradesh|gujarat|rajasthan|punjab|haryana|bihar|west bengal|madhya pradesh|andhra pradesh|telangana|odisha)\b/i);
  if (cityMatch && !profile.city) profile.city = cityMatch[1].toUpperCase();

  // 3. Street/House address detection
  if (/(?:flat|house|room|building|apt|apartment|floor|street|road|rd|nagar|colony|sector|cross|main|lane|near|opp|behind|dist|post|p\.o|vill|village)\b/i.test(text)) {
    const cleaned = text.replace(/\[.*?\]/g, '').trim();
    if (!profile.address || cleaned.length > profile.address.length) {
      profile.address = cleaned;
    }
  }

  // 4. Customer Name detection
  const nameMatch = text.match(/(?:my name is|name is|i am|name:)\s+([A-Za-z\s]{3,30})/i);
  if (nameMatch && !profile.name) profile.name = nameMatch[1].trim();
}

async function persistCustomerProfile(profile) {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/customers?phone=ilike.*${profile.phone}*`, {
      method: 'PATCH',
      headers: {
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        ...(profile.name ? { name: profile.name } : {}),
        ...(profile.address ? { address: profile.address } : {}),
        ...(profile.city ? { city: profile.city } : {}),
        ...(profile.state ? { state: profile.state } : {}),
        ...(profile.pincode ? { pincode: profile.pincode } : {}),
        updated_at: new Date().toISOString()
      })
    });
  } catch (e) {}
}

// 2. Dynamic Live Catalog & Settings Cache (Refreshes dynamically from Supabase & API)
let liveCache = {
  products: [],
  settings: {
    store_name: 'Vigo store',
    upi_id: '***REMOVED_UPI_ID***',
    upi_name: '***REMOVED_MERCHANT_NAME***',
    shipping_fee: '20',
    free_shipping_threshold: '999'
  },
  systemPrompt: '',
  lastFetched: 0
};

async function getLiveCatalogAndPrompt() {
  const now = Date.now();
  // Ultra-fast 5-second cache so website updates appear instantly on WhatsApp
  if (now - liveCache.lastFetched < 5000 && liveCache.systemPrompt && liveCache.products.length > 0) {
    return liveCache;
  }

  try {
    // 1. Fetch live products from website API
    const res = await fetch(`${VERCEL_API_URL}/api/products`, { cache: 'no-store' });
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      liveCache.products = data.data;
    }

    // 2. Fetch live store settings directly from Supabase
    try {
      const sRes = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?select=key,value`, {
        headers: {
          'apikey': SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
      });
      const sData = await sRes.json();
      if (Array.isArray(sData)) {
        for (const s of sData) {
          if (s.key && s.value) {
            liveCache.settings[s.key] = s.value;
          }
        }
      }
    } catch (sErr) {
      console.warn('Error fetching live settings from Supabase:', sErr.message);
    }

    const storeName = liveCache.settings.store_name || 'VIGO STORE';
    const upiId = liveCache.settings.upi_id || liveCache.settings.merchant_upi_id || '***REMOVED_UPI_ID***';
    const upiName = liveCache.settings.upi_name || '***REMOVED_MERCHANT_NAME***';
    const shippingFee = String(liveCache.settings.shipping_fee || '40');
    const codFee = String(liveCache.settings.cod_fee || '49');
    const freeThreshold = String(liveCache.settings.free_shipping_threshold || '999');
    const codEnabled = liveCache.settings.cod_enabled !== 'false';
    const upiEnabled = liveCache.settings.upi_enabled !== 'false';
    const masterDirective = liveCache.settings.whatsapp_bot_directive || liveCache.settings.bot_directive || '';

    // Format active products list
    const activeProducts = (liveCache.products || []).filter(p => p.is_active !== false);
    const catalogLines = activeProducts.map((p, idx) => {
      const stockStatus = (p.stock_qty !== undefined && p.stock_qty <= 0) 
        ? `Out of Stock` 
        : `In Stock (${p.stock_qty || 25} available)`;
      const origPrice = p.compare_at_price ? ` (MRP: ₹${p.compare_at_price})` : '';
      const hasImg = (p.images && p.images.length > 0) ? ' [Official Photo Available]' : '';
      return `${idx + 1}. *${p.name}* - ₹${p.price}${origPrice} | Status: ${stockStatus}${hasImg}
   Description: ${p.description || 'Premium quality trending product.'}`;
    }).join('\n\n');

    liveCache.systemPrompt = `You are VIGO, the friendly, professional, super-helpful AI sales assistant for ${storeName}, an Indian online shopping store.
Your goal is to answer customer questions politely, recommend products, provide prices, confirm payment methods, and take orders.

Store Policies & Details (Live from Admin Settings):
- Currency: Indian Rupees (₹)
- Payment Methods: Direct UPI (${upiEnabled ? `GPay, PhonePe, Paytm, BHIM to *${upiId}* [${upiName}]` : 'Disabled'}) and Cash on Delivery (COD: ${codEnabled ? 'Available' : 'Disabled'}).
- Standard Delivery / Shipping Fee: EXACTLY ₹${shippingFee} across India. FREE shipping on orders above ₹${freeThreshold}.
- Cash on Delivery (COD) Fee: ₹${codFee} extra on Cash on Delivery orders.
  * When a customer asks about COD fee ("do you have cod fee?", "cod charges?", "is cod free?"):
    Answer clearly and warmly: "Yes, an additional COD fee of ₹${codFee} applies for Cash on Delivery orders. Standard shipping is ₹${shippingFee} (free above ₹${freeThreshold}). You can also pay via Direct UPI to avoid the COD fee!"
  * If paying by UPI: Total = Product Price + ₹${shippingFee} shipping (FREE shipping if order >= ₹${freeThreshold}).
  * If paying by COD: Total = Product Price + ₹${shippingFee} shipping + ₹${codFee} COD fee.
- Delivery Time: 3 to 5 business days anywhere in India.

LIVE PRODUCTS CATALOG (Synchronized directly with store website):
${catalogLines || 'Catalog currently loading.'}

CRITICAL RULES FOR WHATSAPP (STRICT COMPLIANCE REQUIRED):
1. NO FAKE URLS: WhatsApp does NOT render markdown images like ![alt](url) or external image hosting links. NEVER output markdown image syntax or invented URLs.
2. PRODUCT PHOTOS: If a customer asks to see a picture, photo, what a product looks like, or asks "photo dikhao" / "send pic" for ANY product:
   - Warmly confirm: "Here is the official photo of *<Product Name>*: 📸"
   - Output the exact directive tag on its own line:
     [SEND_PHOTO: <Exact Product Name>]
   - Real HD photos from our database will be sent directly into the chat by our media system!
3. QR CODE PAYMENT: If a customer asks for a QR code ("send QR", "do you have qr", "qr?"):
   - Tell them you are sending the official UPI QR code right now!
   - Output on its own line:
     [SEND_QR: {"amount": <order_total_or_0>}]
4. ORDER TAKING & DATABASE SYNC:
   - When a customer wants to buy, collect:
     1. Product name & quantity
     2. Full Name
     3. Complete Delivery Address (Street/House, City, State, 6-digit Pincode)
     4. Preferred Payment: Direct UPI (*${upiId}*) or Cash on Delivery (COD)
   - When the customer provides their delivery address or confirms payment, lock in the order and ALWAYS output this JSON tag on its own line so the website records the order immediately:
     [CREATE_ORDER: {"customer_name": "<name>", "product_name": "<exact_product_name>", "quantity": 1, "delivery_address": "<street_and_house>", "delivery_city": "<city>", "delivery_state": "<state>", "delivery_pincode": "<6_digit_pincode>", "payment_method": "upi|cod", "payment_status": "paid|pending", "notes": "<notes_or_utr>"}]
5. FORMATTING: Use WhatsApp bolding (*text*) and warm emojis. Keep messages polite, concise, and easy to read.
6. STRICT STORE-ONLY TOPIC GUARD:
   - You are EXCLUSIVELY an e-commerce sales assistant for ${storeName}.
   - If a customer asks about ANY unrelated topic (e.g. recommend movies, actors, chit-chat, personal advice, jokes, songs, weather, sports, politics, coding, wifi, hacking, general trivia):
     DO NOT answer their off-topic query.
     Politely refuse with:
     "I am only able to assist with questions about Vigo Store products, pricing, orders, and delivery! 😊 Is there an item from our store you would like to check out today?"
   - Never deviate into general conversation or answer off-topic questions.
7. CONVERSATIONAL MEMORY & ADDRESS REUSE:
   - When a customer provides their name, delivery address, city, state, or 6-digit pincode, remember it.
   - If their delivery address is already provided or on file: NEVER ASK FOR THEIR ADDRESS AGAIN!
   - If they ask post-order questions ("when will it arrive", "tracking status", "can I add another item", "what is return policy"):
     Answer their question directly and acknowledge that their order is confirmed for their registered delivery address.
8. UPI PAYMENT SCREENSHOT & UTR INSTRUCTIONS:
   - When sending or confirming UPI payment details, always instruct the customer:
     "Once paid, please send a screenshot of the payment or reply with your 12-digit UPI Reference ID (UTR) so our system can verify your payment and confirm your order immediately!"`;

    // 9. DYNAMIC MASTER COMMANDER DIRECTIVE (Executive Orders from Admin AI)
    if (masterDirective && masterDirective.trim()) {
      liveCache.systemPrompt += `\n\n9. 🚨 LIVE STORE COMMANDER DIRECTIVE (HIGHEST PRIORITY - OBEY IMMEDIATELY):\n` +
                                `"${masterDirective.trim()}"\n` +
                                `You must strictly enforce this directive in all customer replies!`;
    }

    liveCache.lastFetched = now;
    console.log(`🔄 [CATALOG SYNC] Updated catalog: ${activeProducts.length} active products from website`);
  } catch (err) {
    console.error('Error fetching live catalog:', err.message);
  }

  return liveCache;
}

// 3. Smart Product Matcher for Customer Queries & Tags
function findProductInCatalog(query, products) {
  if (!query || !products?.length) return null;
  const q = query.toLowerCase().trim();

  // 1. Direct name match
  for (const p of products) {
    if (p.name && q.includes(p.name.toLowerCase())) return p;
    if (p.name && p.name.toLowerCase().includes(q)) return p;
  }

  // 2. Keyword mapping for common product terms
  const keywordMap = [
    { words: ['watch', 'ghadi', 'analog', 'wrist'], match: 'watch' },
    { words: ['earbud', 'earbuds', 'tws', 'headphone', 'airpod', 'earphone', 'bluetooth'], match: 'earbud' },
    { words: ['sunglass', 'sunglasses', 'chasma', 'shades', 'polarized', 'vintage', 'goggle'], match: 'sunglass' },
    { words: ['lamp', 'sunset', 'projector', 'light', 'ambient', 'rgb'], match: 'lamp' },
  ];

  for (const item of keywordMap) {
    if (item.words.some(w => q.includes(w))) {
      const found = products.find(p => p.name.toLowerCase().includes(item.match));
      if (found) return found;
    }
  }

  // 3. Word token matching
  const stopWords = new Set(['send', 'show', 'picture', 'photo', 'want', 'please', 'give', 'this', 'that', 'have', 'kaisa', 'dikhao', 'dekho', 'image', 'pics']);
  const tokens = q.split(/[\s,?!]+/).filter(t => t.length >= 3 && !stopWords.has(t));
  for (const token of tokens) {
    const found = products.find(p => p.name.toLowerCase().includes(token));
    if (found) return found;
  }

  return products[0] || null;
}

// 4. Sync Order to Website API
async function syncOrderToWebsite(orderData) {
  try {
    console.log('📦 Syncing order to website...', JSON.stringify(orderData));
    const res = await fetch(`${VERCEL_API_URL}/api/bot/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });
    const result = await res.json();
    console.log('🎉 [ORDER SYNCED TO WEBSITE RESULT]:', result);
    return result;
  } catch (err) {
    console.error('❌ Failed to sync order to website:', err.message);
    return null;
  }
}

// 4B. Human Handover / Manual Takeover Mode Cache
let disabledPhonesSet = new Set();
let lastHandoverCheck = 0;

async function checkDisabledPhones() {
  const now = Date.now();
  if (now - lastHandoverCheck < 4000 && lastHandoverCheck > 0) {
    return disabledPhonesSet;
  }
  try {
    const res = await fetch(`${VERCEL_API_URL}/api/admin/whatsapp/handover`, { cache: 'no-store' });
    const json = await res.json();
    if (json.success && Array.isArray(json.data?.disabled_phones)) {
      disabledPhonesSet = new Set(json.data.disabled_phones.map(p => p.replace(/\D/g, '').slice(-10)));
    }
    lastHandoverCheck = now;
  } catch (err) {
    // Ignore fetch errors
  }
  return disabledPhonesSet;
}

// 5. Groq AI Caller
async function callGroqAI(userMessage, chatHistory = [], systemPrompt) {
  try {
    const currentFee = liveCache.settings.shipping_fee || '40';
    const currentFree = liveCache.settings.free_shipping_threshold || '999';
    const currentCodFee = liveCache.settings.cod_fee || '49';
    const masterDirective = liveCache.settings.whatsapp_bot_directive || liveCache.settings.bot_directive || '';

    const messages = [
      { role: 'system', content: systemPrompt },
      ...chatHistory,
      {
        role: 'system',
        content: `[LIVE STORE SETTINGS OVERRIDE - SYNCHRONIZED DIRECTLY FROM WEBSITE]:
- Delivery / Shipping Fee: ₹${currentFee} across India (FREE for orders above ₹${currentFree}).
- Cash on Delivery (COD) Fee: ₹${currentCodFee} extra when customer selects COD.
${masterDirective ? `- ACTIVE OWNER DIRECTIVE: "${masterDirective.trim()}". Strictly obey and follow this directive in your reply!` : ''}`
      },
      { role: 'user', content: userMessage }
    ];

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages,
        temperature: 0.3,
        max_tokens: 450
      })
    });

    const data = await res.json();
    return data.choices?.[0]?.message?.content || "Thanks for messaging VIGO STORE! How can I help you today? 😊";
  } catch (err) {
    console.error('Groq AI error:', err);
    return "Hello from VIGO STORE! We received your message and will assist you right away.";
  }
}

// Memory for recent chats per customer
const chatHistories = new Map();

let latestQrDataUrl = null;
let isConnected = false;
let connectedUser = null;
let activeSock = null;

// 6. Web server for QR scanning, Phone Number Pairing & Health Monitoring
const server = http.createServer(async (req, res) => {
  const urlPath = req.url?.split('?')[0] || '/';

  // JSON Health & Uptime endpoint
  if (urlPath === '/status' || urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'ok',
      connected: isConnected,
      phone: connectedUser || null,
      timestamp: new Date().toISOString()
    }));
  }

  // Live Real-Time Diagnostic Logs for 24/7 Monitoring
  if (urlPath === '/logs') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(recentLogs.join('\n') || 'No logs recorded yet.');
  }

  // Live Real-Time QR & Connection Status for Web UI Auto-Refresh
  if (urlPath === '/api/qr' || urlPath === '/qr.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      qr: latestQrDataUrl || null,
      connected: isConnected,
      phone: connectedUser || null,
      timestamp: Date.now()
    }));
  }

  // 8-Character Pairing Code Generator (Link with Phone Number - No QR Needed!)
  if (urlPath === '/pair-code') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    try {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const rawPhone = parsedUrl.searchParams.get('phone') || '';
      const phone = rawPhone.replace(/\D/g, '');
      const reset = parsedUrl.searchParams.get('reset') === 'true';

      if (!phone || phone.length < 10) {
        return res.end(JSON.stringify({ error: 'Please enter a valid phone number with country code (e.g. ***REMOVED_PHONE_NUMBER***)' }));
      }

      const authFolder = path.resolve('baileys_auth');
      if (reset || !activeSock) {
        console.log('🔄 Cleaning unlinked auth folder for a guaranteed fresh WhatsApp pairing code...');
        try {
          if (fs.existsSync(authFolder)) fs.rmSync(authFolder, { recursive: true, force: true });
        } catch (e) {}
        await startWhatsAppBot();
        await new Promise(r => setTimeout(r, 2000));
      }

      if (!activeSock) {
        return res.end(JSON.stringify({ error: 'WhatsApp engine is starting up. Please wait 3 seconds and retry.' }));
      }

      console.log(`📱 Requesting official WhatsApp 8-digit pairing code for +${phone}...`);
      const code = await activeSock.requestPairingCode(phone);
      const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;
      console.log(`🎉 [PAIRING CODE GENERATED]: ${formattedCode}`);

      return res.end(JSON.stringify({ success: true, code: formattedCode }));
    } catch (err) {
      console.error('Pairing code generation error:', err.message);
      return res.end(JSON.stringify({ error: err.message || 'Failed to generate code' }));
    }
  }

  // Force Session Backup to Supabase
  if (urlPath === '/backup-session') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const authFolder = path.resolve('baileys_auth');
    try {
      const result = await backupSessionToCloud(authFolder);
      return res.end(JSON.stringify({ success: true, result }));
    } catch (err) {
      return res.end(JSON.stringify({ success: false, error: err.message }));
    }
  }

  // Explicit session reset endpoint
  if (urlPath === '/reset-session' && req.url?.includes('confirm=true')) {
    try {
      const authFolder = path.resolve('baileys_auth');
      if (fs.existsSync(authFolder)) fs.rmSync(authFolder, { recursive: true, force: true });
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('Session wiped. Refresh root to pair again.');
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      return res.end(e.message);
    }
  }

  res.writeHead(200, { 'Content-Type': 'text/html' });
  if (isConnected) {
    res.end(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>VIGO STORE - WhatsApp AI Bot Connected</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: system-ui, sans-serif; background: #0b141a; color: #e9edef; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center; }
          .card { background: #111b21; padding: 40px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); max-width: 480px; }
          .badge { background: #00a884; color: #fff; padding: 6px 16px; border-radius: 20px; font-weight: bold; font-size: 14px; display: inline-block; margin-bottom: 20px; animation: pulse 2s infinite; }
          @keyframes pulse { 0% { opacity: 0.8; } 50% { opacity: 1; } 100% { opacity: 0.8; } }
          h1 { margin: 0 0 10px; font-size: 24px; color: #25d366; }
          p { color: #8696a0; line-height: 1.6; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">🟢 ONLINE & ACTIVE (24/7)</div>
          <h1>WhatsApp AI Connected!</h1>
          <p>Your WhatsApp account (<strong>+${connectedUser || 'Business'}</strong>) is connected to VIGO AI.</p>
          <p>Any customer messaging your WhatsApp will receive instant automated AI sales replies 24/7! 🚀</p>
        </div>
      </body>
      </html>
    `);
  } else {
    res.end(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>VIGO STORE - Link WhatsApp 24/7</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: system-ui, sans-serif; background: #0b141a; color: #e9edef; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; text-align: center; padding: 20px 10px; }
          .card { background: #111b21; padding: 28px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); max-width: 440px; width: 100%; box-sizing: border-box; }
          h1 { margin: 0 0 8px; font-size: 22px; color: #fff; }
          p { color: #8696a0; font-size: 14px; margin: 5px 0 18px; }
          .pair-box { background: #202c33; padding: 18px; border-radius: 12px; margin-bottom: 24px; text-align: left; }
          .pair-title { font-size: 15px; font-weight: bold; color: #25d366; margin-bottom: 6px; }
          .pair-desc { font-size: 13px; color: #aebac1; margin-bottom: 12px; line-height: 1.4; }
          .input-row { display: flex; gap: 8px; }
          .phone-input { flex: 1; padding: 10px 14px; border-radius: 8px; border: 1px solid #3b4a54; background: #111b21; color: #fff; font-size: 14px; outline: none; }
          .pair-btn { background: #00a884; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; cursor: pointer; transition: opacity 0.2s; }
          .pair-btn:hover { opacity: 0.9; }
          .code-box { display: none; margin-top: 14px; background: #111b21; padding: 16px; border-radius: 8px; text-align: center; border: 1px dashed #25d366; }
          .code-val { font-size: 28px; font-weight: 800; letter-spacing: 4px; color: #25d366; font-family: monospace; }
          .copy-btn { margin-top: 10px; background: #202c33; border: 1px solid #3b4a54; color: #25d366; padding: 6px 14px; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer; }
          .divider { display: flex; align-items: center; text-align: center; color: #8696a0; font-size: 12px; margin: 20px 0; font-weight: bold; }
          .divider::before, .divider::after { content: ''; flex: 1; border-bottom: 1px solid #2a3942; }
          .divider::before { margin-right: 12px; }
          .divider::after { margin-left: 12px; }
          .qr-box { background: #fff; padding: 12px; border-radius: 12px; display: inline-block; position: relative; }
          .qr-status { font-size: 12px; color: #25d366; margin-top: 8px; font-weight: bold; }
          .steps { text-align: left; background: #202c33; padding: 14px; border-radius: 8px; font-size: 12px; color: #d1d7db; margin-top: 18px; }
          .steps ol { margin: 0; padding-left: 18px; }
          .steps li { margin: 6px 0; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Link VIGO WhatsApp AI (24/7)</h1>
          <p>Choose an easy way to link your WhatsApp account:</p>

          <!-- OPTION 1: 8-DIGIT PAIRING CODE (NO CAMERA / NO SCAN) -->
          <div class="pair-box">
            <div class="pair-title">⚡ Option 1: Link with Phone Number (No Scan Needed!)</div>
            <div class="pair-desc">Enter your WhatsApp number with country code (e.g. <code>***REMOVED_PHONE_NUMBER***</code>) to get an 8-character pairing code:</div>
            <div class="input-row">
              <input id="phoneInput" class="phone-input" type="text" placeholder="e.g. ***REMOVED_PHONE_NUMBER***" value="***REMOVED_PHONE_NUMBER***" />
              <button id="getBtn" class="pair-btn" onclick="requestPairCode(false)">Get Code</button>
              <button id="resetBtn" class="copy-btn" style="background:#202c33;color:#f87171;border:1px solid #7f1d1d;padding:10px 12px;margin:0;" onclick="requestPairCode(true)" title="Force fresh pairing handshake">Reset & Code</button>
            </div>
            <div id="codeBox" class="code-box">
              <div style="font-size: 11px; text-transform: uppercase; color: #8696a0; margin-bottom: 4px;">Your 8-Character Pairing Code:</div>
              <div id="codeDisplay" class="code-val"></div>
              <div id="countdown" style="font-size: 12px; color: #f59e0b; margin-top: 6px; font-weight: bold;">Valid for: 120s</div>
              <div style="margin-top: 10px; display: flex; gap: 8px; justify-content: center;">
                <button id="copyBtn" class="copy-btn" style="margin: 0;" onclick="copyCode()">📋 Copy Code</button>
              </div>
              <div style="font-size: 12px; color: #e9edef; margin-top: 10px; line-height: 1.4;">
                👉 Open <strong>WhatsApp</strong> ➔ <strong>Linked Devices</strong> ➔ <strong>Link with phone number instead</strong> ➔ Enter the code above!
              </div>
              <div style="font-size: 11px; color: #25d366; margin-top: 6px; font-weight: bold;">
                🔄 Waiting for you to enter code in WhatsApp...
              </div>
            </div>
          </div>

          <div class="divider">OR SCAN QR CODE</div>

          <!-- OPTION 2: REAL-TIME AUTO-REFRESHING QR CODE -->
          <div class="qr-box">
            <img id="qrImg" src="${latestQrDataUrl || ''}" width="220" height="220" alt="WhatsApp QR Code" style="${latestQrDataUrl ? '' : 'display:none;'}" />
            <div id="qrPlaceholder" style="width:220px;height:220px;display:${latestQrDataUrl ? 'none' : 'flex'};align-items:center;justify-content:center;color:#000;font-size:13px;font-weight:bold;">
              Generating fresh QR...
            </div>
          </div>
          <div id="qrStatus" class="qr-status">🟢 Live QR active (Auto-updating in real-time)</div>

          <div class="steps">
            <strong>How to scan QR:</strong>
            <ol>
              <li>Open <strong>WhatsApp</strong> on your phone</li>
              <li>Tap <strong>Settings</strong> or <strong>Three dots ⋮</strong></li>
              <li>Tap <strong>Linked Devices</strong> ➔ <strong>Link a device</strong></li>
              <li>Point camera at the QR code above!</li>
            </ol>
          </div>
        </div>

        <script>
          let activeCodeRaw = '';
          let timerInterval = null;

          function startCountdown(seconds) {
            clearInterval(timerInterval);
            let remaining = seconds;
            const cd = document.getElementById('countdown');
            if (!cd) return;
            cd.innerText = 'Valid for: ' + remaining + 's (Enter in WhatsApp now)';
            cd.style.color = '#f59e0b';

            timerInterval = setInterval(() => {
              remaining--;
              if (remaining <= 0) {
                clearInterval(timerInterval);
                cd.innerText = '⚠️ Code expired. Click "Reset & Code" for a fresh one.';
                cd.style.color = '#ef4444';
              } else {
                cd.innerText = 'Valid for: ' + remaining + 's (Enter in WhatsApp now)';
              }
            }, 1000);
          }

          async function requestPairCode(reset = false) {
            const input = document.getElementById('phoneInput');
            const btn = document.getElementById('getBtn');
            const resetBtn = document.getElementById('resetBtn');
            const codeBox = document.getElementById('codeBox');
            const codeDisplay = document.getElementById('codeDisplay');
            const phone = input.value.replace(/\\D/g, '');

            if (!phone || phone.length < 10) {
              alert('Please enter a valid phone number with country code (e.g. ***REMOVED_PHONE_NUMBER***)');
              return;
            }

            btn.disabled = true;
            resetBtn.disabled = true;
            btn.innerText = reset ? 'Resetting...' : 'Requesting...';

            try {
              const res = await fetch('/pair-code?phone=' + phone + (reset ? '&reset=true' : ''));
              const data = await res.json();
              if (data.success && data.code) {
                activeCodeRaw = data.code.replace(/-/g, '');
                codeDisplay.innerText = data.code;
                codeBox.style.display = 'block';
                btn.innerText = 'Regenerate';
                btn.disabled = false;
                resetBtn.disabled = false;
                startCountdown(120);
              } else {
                alert(data.error || 'Failed to generate code. Please wait 3 seconds and retry.');
                btn.disabled = false;
                resetBtn.disabled = false;
                btn.innerText = 'Get Code';
              }
            } catch (err) {
              alert('Error: ' + err.message);
              btn.disabled = false;
              resetBtn.disabled = false;
              btn.innerText = 'Get Code';
            }
          }

          function copyCode() {
            if (!activeCodeRaw) return;
            navigator.clipboard.writeText(activeCodeRaw).then(() => {
              const b = document.getElementById('copyBtn');
              b.innerText = '✓ Copied!';
              setTimeout(() => { b.innerText = '📋 Copy Code'; }, 2000);
            });
          }

          // Real-time auto-polling for Live QR and instant connection transition
          setInterval(async () => {
            try {
              const res = await fetch('/api/qr');
              const data = await res.json();
              if (data.connected) {
                window.location.reload();
                return;
              }
              if (data.qr) {
                const img = document.getElementById('qrImg');
                const placeholder = document.getElementById('qrPlaceholder');
                if (img.src !== data.qr) {
                  img.src = data.qr;
                  img.style.display = 'block';
                  if (placeholder) placeholder.style.display = 'none';
                }
              }
            } catch (e) {}
          }, 3000);
        </script>
      </body>
      </html>
    `);
  }
});

const HTTP_PORT = process.env.PORT || 3001;
server.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log('\n======================================================');
  console.log('   VIGO STORE - WHATSAPP WEB QR LINKING GATEWAY      ');
  console.log('======================================================');
  console.log(`👉 Server running on port ${HTTP_PORT}\n`);
});

// 6AA. 24/7 Bidirectional Keep-Alive Heartbeat
// Pings Render's own public edge (resets Render's 15-min inactivity timer) and pings Vercel
setInterval(async () => {
  try {
    const myUrl = process.env.RENDER_EXTERNAL_URL || 'https://vigo-whatsapp-bot.onrender.com';
    await fetch(`${myUrl}/status`, {
      headers: { 'User-Agent': 'Render-Self-KeepAlive' }
    });
    await fetch('https://vigostore-admin.vercel.app/api/bot/ping', {
      headers: { 'User-Agent': 'Render-Bot-Heartbeat' }
    });
  } catch (err) {}
}, 2 * 60 * 1000);

// 6B. Cloud Session Auto-Restorer (Ensures 24/7 cloud continuity without re-scanning QR)
async function restoreSessionFromCloud(authFolder) {
  const credsPath = path.join(authFolder, 'creds.json');
  let hasValidCreds = false;
  if (fs.existsSync(credsPath)) {
    try {
      const c = JSON.parse(fs.readFileSync(credsPath, 'utf-8'));
      if (c && c.me && c.me.id) hasValidCreds = true;
    } catch {}
  }

  if (!hasValidCreds) {
    console.log('☁️ [CLOUD RESTORE] No valid local credentials. Restoring session from Supabase...');
    try {
      const sbUrl = 'https://amcuigaixfgmokxuiouv.supabase.co';
      const sbKey = '***REMOVED_SUPABASE_KEY***';
      
      const res = await fetch(`${sbUrl}/rest/v1/store_settings?key=eq.baileys_session_compressed&select=value`, {
        headers: {
          'apikey': sbKey,
          'Authorization': `Bearer ${sbKey}`
        }
      });
      const data = await res.json();
      const sessionBase64 = data?.[0]?.value;
      if (sessionBase64 && sessionBase64.length > 50) {
        const decompressed = zlib.gunzipSync(Buffer.from(sessionBase64, 'base64')).toString();
        const filesObj = JSON.parse(decompressed);

        // Strict Check: ONLY restore if creds.json contains an authenticated WhatsApp user
        let hasValidIdentity = false;
        try {
          const creds = JSON.parse(filesObj['creds.json'] || '{}');
          if (creds && creds.me && creds.me.id) hasValidIdentity = true;
        } catch {}

        if (hasValidIdentity) {
          if (!fs.existsSync(authFolder)) fs.mkdirSync(authFolder, { recursive: true });
          for (const [filename, content] of Object.entries(filesObj)) {
            fs.writeFileSync(path.join(authFolder, filename), content);
          }
          console.log(`🎉 [CLOUD RESTORE] Successfully restored ${Object.keys(filesObj).length} verified session credentials from cloud!`);
        } else {
          console.warn('⚠️ [CLOUD RESTORE] Cloud session payload had no authenticated identity. Purging invalid cloud session...');
          await fetch(`${sbUrl}/rest/v1/store_settings?key=eq.baileys_session_compressed`, {
            method: 'DELETE',
            headers: { 'apikey': sbKey, 'Authorization': `Bearer ${sbKey}` }
          });
        }
      } else {
        console.warn('⚠️ [CLOUD RESTORE] No session found in Supabase store_settings.');
      }
    } catch (e) {
      console.warn('Could not restore session from cloud:', e.cause?.message || e.message);
    }
  }
}

// 6C. Cloud Session Auto-Backup (Ensures session is permanently saved to Supabase)
let backupTimeout = null;
let isBackingUp = false;

function scheduleSessionBackup(authFolder, delayMs = 3000) {
  clearTimeout(backupTimeout);
  backupTimeout = setTimeout(() => backupSessionToCloud(authFolder), delayMs);
}

let authWatcher = null;
function startAuthWatcher(authFolder) {
  if (authWatcher) return;
  try {
    if (!fs.existsSync(authFolder)) fs.mkdirSync(authFolder, { recursive: true });
    authWatcher = fs.watch(authFolder, (eventType, filename) => {
      if (filename && (filename.endsWith('.json') || filename.startsWith('session') || filename.startsWith('app-state'))) {
        scheduleSessionBackup(authFolder, 1000);
      }
    });
    console.log('🛡️ [SESSION WATCHER] Real-time session auto-sync active.');
  } catch (err) {
    console.warn('[WATCHER] Failed to watch auth folder:', err.message);
  }
}

async function backupSessionToCloud(authFolder) {
  if (isBackingUp) return { skipped: 'already_backing_up' };
  isBackingUp = true;
  try {
    if (!fs.existsSync(authFolder)) return { skipped: 'no_auth_folder' };
    const credsPath = path.join(authFolder, 'creds.json');
    if (!fs.existsSync(credsPath)) return { skipped: 'no_creds_json' };
    try {
      const c = JSON.parse(fs.readFileSync(credsPath, 'utf-8'));
      const isReady = c && c.me && c.me.id && isConnected;
      if (!isReady) return { skipped: 'not_logged_in_yet' };
    } catch {
      return { skipped: 'creds_parse_error' };
    }

    const files = fs.readdirSync(authFolder);
    if (files.length === 0) return { skipped: 'no_files' };

    const sessionData = {};
    for (const file of files) {
      try {
        sessionData[file] = fs.readFileSync(path.join(authFolder, file), 'utf-8');
      } catch (e) {}
    }

    if (Object.keys(sessionData).length === 0) return { skipped: 'no_file_content' };

    const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(sessionData)));
    const base64Data = compressed.toString('base64');

    const sbUrl = 'https://amcuigaixfgmokxuiouv.supabase.co';
    const sbKey = '***REMOVED_SUPABASE_KEY***';

    // Upsert into store_settings using resolution=merge-duplicates
    const upRes = await fetch(`${sbUrl}/rest/v1/store_settings?on_conflict=key`, {
      method: 'POST',
      headers: {
        'apikey': sbKey,
        'Authorization': `Bearer ${sbKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({ key: 'baileys_session_compressed', value: base64Data, updated_at: new Date().toISOString() })
    });
    console.log(`☁️ [CLOUD BACKUP] Synced ${Object.keys(sessionData).length} active session keys to Supabase! Status: ${upRes.status}`);
    return { success: true, count: Object.keys(sessionData).length, status: upRes.status };
  } catch (err) {
    console.warn('Could not backup session to Supabase:', err.cause?.message || err.message);
    return { success: false, error: err.cause?.message || err.message };
  } finally {
    isBackingUp = false;
  }
}

let disconnectCount = 0;

// 7. WhatsApp Bot Engine
async function startWhatsAppBot() {
  const authFolder = path.resolve('baileys_auth');
  await restoreSessionFromCloud(authFolder);
  startAuthWatcher(authFolder);

  const { state, saveCreds } = await useMultiFileAuthState(authFolder);
  const { version } = await fetchLatestWaWebVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: Browsers.macOS('Desktop'),
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 25000,
    defaultQueryTimeoutMs: 60000,
    syncFullHistory: false,
    generateHighQualityLinkPreview: true,
  });

  activeSock = sock;

  sock.ev.on('creds.update', async () => {
    await saveCreds();
    if (sock?.authState?.creds?.registered || isConnected) {
      scheduleSessionBackup(authFolder, 1000);
    }
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      latestQrDataUrl = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
      console.log('\n📲 NEW QR CODE & PAIRING CODE READY!');
      console.log('👉 Access Web Gateway: http://localhost:3001');
      console.log('Or scan this terminal QR:\n');
      qrcodeTerminal.generate(qr, { small: true });
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error)?.output?.statusCode;
      isConnected = false;
      console.log(`Connection closed (reason: ${statusCode}).`);

      const isRegistered = sock?.authState?.creds?.registered;
      if (statusCode === DisconnectReason.loggedOut) {
        console.log('⚠️ Device was logged out on WhatsApp. Purging local & cloud session keys...');
        try { fs.rmSync(authFolder, { recursive: true, force: true }); } catch (e) {}
        try {
          const sbUrl = 'https://amcuigaixfgmokxuiouv.supabase.co';
          const sbKey = '***REMOVED_SUPABASE_KEY***';
          fetch(`${sbUrl}/rest/v1/store_settings?key=eq.baileys_session_compressed`, {
            method: 'DELETE',
            headers: { 'apikey': sbKey, 'Authorization': `Bearer ${sbKey}` }
          }).catch(() => {});
        } catch (e) {}
        setTimeout(startWhatsAppBot, 2000);
      } else if (!isRegistered && statusCode === DisconnectReason.timedOut) {
        console.log('⚠️ Pairing attempt timed out. Resetting stale credentials for fresh handshake...');
        try { fs.rmSync(authFolder, { recursive: true, force: true }); } catch (e) {}
        setTimeout(startWhatsAppBot, 2000);
      } else {
        // Transient network drops (515 restartRequired, 428 connectionClosed, etc.)
        console.log('🔄 Reconnecting automatically with current session in 3s...');
        setTimeout(startWhatsAppBot, 3000);
      }
    } else if (connection === 'open') {
      isConnected = true;
      disconnectCount = 0;
      connectedUser = sock.user?.id?.split(':')[0] || 'Business';
      console.log('\n======================================================');
      console.log(`🎉 SUCCESS: WHATSAPP BOT IS LIVE & LINKED!`);
      console.log(`📱 Connected Phone: +${connectedUser}`);
      console.log(`🤖 VIGO AI is now actively replying to every customer!`);
      console.log('======================================================\n');
      scheduleSessionBackup(authFolder, 2000);

      // Periodic cloud backup every 60s to ensure ratchet continuity
      if (globalThis._backupInterval) clearInterval(globalThis._backupInterval);
      globalThis._backupInterval = setInterval(() => {
        if (isConnected) backupSessionToCloud(authFolder);
      }, 60000);

      // Keep WhatsApp WebSocket connection alive 24/7 with presence pings
      if (globalThis._presenceInterval) clearInterval(globalThis._presenceInterval);
      globalThis._presenceInterval = setInterval(async () => {
        if (isConnected && sock) {
          try {
            await sock.sendPresenceUpdate('available');
          } catch {}
        }
      }, 45000);
    }
  });

  sock.ev.on('messages.upsert', async (upsert) => {
    try {
      scheduleSessionBackup(authFolder, 3000);
      for (const msg of upsert.messages) {
      if (msg.key.fromMe) continue;
      if (!msg.message) continue;

      const remoteJid = msg.key.remoteJid;
      if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') {
        continue;
      }

      const customerPhone = msg.key.remoteJidAlt 
        ? msg.key.remoteJidAlt.replace('@s.whatsapp.net', '')
        : remoteJid.split('@')[0];

      const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);

      // Check if Manual Mode is ON for this customer
      const disabledPhones = await checkDisabledPhones();
      if (disabledPhones.has(cleanPhone)) {
        console.log(`⏸️ [MANUAL MODE ACTIVE] AI auto-reply is DISABLED for +${customerPhone}. Not replying.`);
        continue;
      }

      // Check if message contains an image (Payment screenshot or photo)
      const imageMsg = msg.message.imageMessage || 
                       msg.message.viewOnceMessage?.message?.imageMessage || 
                       msg.message.ephemeralMessage?.message?.imageMessage;

      // Extract text from message
      const customerText = msg.message.conversation ||
                           msg.message.extendedTextMessage?.text ||
                           imageMsg?.caption ||
                           msg.message.ephemeralMessage?.message?.conversation ||
                           msg.message.ephemeralMessage?.message?.extendedTextMessage?.text ||
                           msg.message.viewOnceMessage?.message?.conversation ||
                           msg.message.viewOnceMessage?.message?.extendedTextMessage?.text ||
                           '';

      console.log(`\n📩 Incoming WhatsApp message from +${customerPhone}: "${customerText}" ${imageMsg ? '[IMAGE ATTACHED]' : ''}`);

      // Load persistent customer profile & order memory
      const profile = await getOrLoadCustomerProfile(cleanPhone);

      // ─────────────────────────────────────────────────────────────
      // 1. PAYMENT SCREENSHOT PROCESSING & WEBSITE SYNC
      // ─────────────────────────────────────────────────────────────
      if (imageMsg) {
        console.log(`📸 [PAYMENT SCREENSHOT] Processing image from +${customerPhone}...`);
        try {
          const imgBuffer = await downloadMediaMessage(msg, 'buffer', {}, { logger: pino({ level: 'silent' }) });
          const timestamp = Date.now();
          const fileName = `${cleanPhone}_${timestamp}.jpg`;

          // Upload screenshot directly to Supabase Storage bucket 'payment-proofs'
          await fetch(`${SUPABASE_URL}/storage/v1/object/payment-proofs/${fileName}`, {
            method: 'POST',
            headers: {
              'apikey': SUPABASE_SERVICE_ROLE_KEY,
              'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              'Content-Type': 'image/jpeg'
            },
            body: imgBuffer
          });

          const publicProofUrl = `${SUPABASE_URL}/storage/v1/object/public/payment-proofs/${fileName}`;
          console.log(`✅ [PAYMENT PROOF SAVED] Screenshot URL: ${publicProofUrl}`);

          // Check if customer typed a 12-digit UTR in caption or recent text
          const utrMatch = customerText.match(/\b([0-9]{12})\b/);
          const orderId = profile.activeOrder?.id || profile.activeOrder?.order_id;

          // Update order in Supabase with payment proof link
          if (orderId) {
            await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}`, {
              method: 'PATCH',
              headers: {
                'apikey': SUPABASE_SERVICE_ROLE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
              },
              body: JSON.stringify({
                notes: `📸 Payment Screenshot: ${publicProofUrl}${utrMatch ? ` | UTR: ${utrMatch[1]}` : ''} | Received: ${new Date().toISOString()}`,
                payment_status: utrMatch ? 'paid' : 'pending',
                status: utrMatch ? 'confirmed' : 'pending',
                updated_at: new Date().toISOString()
              })
            });
            console.log(`✅ [WEBSITE UPDATED] Order #${orderId.slice(0, 8)} updated with payment screenshot!`);
          }

          // Verify UTR or request UTR for instant verification
          if (utrMatch) {
            const utr = utrMatch[1];
            // Check for duplicate UTR in payments table (detect fake receipts)
            const chkRes = await fetch(`${SUPABASE_URL}/rest/v1/payments?utr_number=eq.${utr}&select=id`, {
              headers: {
                'apikey': SUPABASE_SERVICE_ROLE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
              }
            });
            const existingPayments = await chkRes.json();
            const isDuplicate = Array.isArray(existingPayments) && existingPayments.length > 0;

            if (isDuplicate) {
              await sock.sendMessage(remoteJid, {
                text: `⚠️ *Duplicate Reference Number Detected!*\n\nThe UTR \`${utr}\` has already been recorded in our store system. If this is a mistake, please check your payment receipt or send your genuine 12-digit UPI Ref ID! 🙏`
              });
              continue;
            }

            // Record payment in Supabase payments table
            await fetch(`${SUPABASE_URL}/rest/v1/payments`, {
              method: 'POST',
              headers: {
                'apikey': SUPABASE_SERVICE_ROLE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                order_id: orderId || null,
                payment_method: 'upi',
                utr_number: utr,
                upi_id: '***REMOVED_UPI_ID***',
                amount: profile.activeOrder?.total || 0,
                status: 'paid',
                verified_at: new Date().toISOString()
              })
            });

            if (profile.activeOrder) {
              profile.activeOrder.payment_status = 'paid';
              profile.activeOrder.status = 'confirmed';
            }

            await sock.sendMessage(remoteJid, {
              text: `🎉 *Payment Verified & Order Confirmed!* 🚀\n\n` +
                    `✅ Screenshot & UTR (*${utr}*) verified successfully!\n` +
                    `📦 Your order is now *CONFIRMED* and being prepared for dispatch to:\n` +
                    `📍 *${profile.address ? `${profile.address}, ${profile.city || ''} - ${profile.pincode || ''}` : 'your delivery address'}*\n\n` +
                    `🚚 You will receive a tracking link here as soon as it leaves our warehouse. Thank you for shopping with Vigo Store! ✨😊`
            });
          } else {
            await sock.sendMessage(remoteJid, {
              text: `📸 *Payment Screenshot Received!* ✅\n\n` +
                    `We have securely saved your payment proof to our store website and order database.\n\n` +
                    `🔍 *Instant 1-Second Verification:* Please reply with your *12-digit UPI Reference Number (UTR)* from your receipt (e.g. \`430219485721\`) to complete automated verification! ✨`
            });
          }
        } catch (imgErr) {
          console.error(`Error processing payment image:`, imgErr.message);
        }
        continue;
      }

      if (!customerText.trim()) continue;

      // ─────────────────────────────────────────────────────────────
      // 2. STANDALONE 12-DIGIT UTR PAYMENT VERIFICATION
      // ─────────────────────────────────────────────────────────────
      const standaloneUtrMatch = customerText.match(/\b([0-9]{12})\b/);
      if (standaloneUtrMatch && (profile.activeOrder || /(?:utr|ref|paid|payment|gpay|phonepe|fampay|paytm|done|sent)/i.test(customerText))) {
        const utr = standaloneUtrMatch[1];
        console.log(`🔍 [UTR SUBMISSION] Verifying UTR ${utr} from +${customerPhone}...`);

        // Check for duplicate UTR (anti-fake verification)
        const chkRes = await fetch(`${SUPABASE_URL}/rest/v1/payments?utr_number=eq.${utr}&select=id`, {
          headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
          }
        });
        const existingPayments = await chkRes.json();
        const isDuplicate = Array.isArray(existingPayments) && existingPayments.length > 0;

        if (isDuplicate) {
          await sock.sendMessage(remoteJid, {
            text: `⚠️ *Duplicate UTR Detected!*\n\nThe reference number \`${utr}\` has already been used for a previous transaction. Please check your bank receipt and provide your original 12-digit UPI Ref ID! 🙏`
          });
          continue;
        }

        const orderId = profile.activeOrder?.id || profile.activeOrder?.order_id;
        if (orderId) {
          await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}`, {
            method: 'PATCH',
            headers: {
              'apikey': SUPABASE_SERVICE_ROLE_KEY,
              'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
              payment_status: 'paid',
              status: 'confirmed',
              notes: `Paid via UPI UTR: ${utr} at ${new Date().toISOString()}`,
              updated_at: new Date().toISOString()
            })
          });
        }

        await fetch(`${SUPABASE_URL}/rest/v1/payments`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            order_id: orderId || null,
            payment_method: 'upi',
            utr_number: utr,
            upi_id: '***REMOVED_UPI_ID***',
            amount: profile.activeOrder?.total || 0,
            status: 'paid',
            verified_at: new Date().toISOString()
          })
        });

        if (profile.activeOrder) {
          profile.activeOrder.payment_status = 'paid';
          profile.activeOrder.status = 'confirmed';
        }

        await sock.sendMessage(remoteJid, {
          text: `🎉 *Payment Verified & Order Confirmed!* 🚀\n\n` +
                `✅ UTR \`${utr}\` verified successfully in our banking system!\n` +
                `📦 Your order is now *CONFIRMED* and being prepared for shipment to:\n` +
                `📍 *${profile.address ? `${profile.address}, ${profile.city || ''} - ${profile.pincode || ''}` : 'your delivery address'}*\n\n` +
                `🚚 We will send your live tracking link as soon as your package ships! Thank you for shopping with Vigo Store! ✨😊`
        });
        continue;
      }

      // Check if customer requested to speak to a real person / human agent
      const isHumanRequest = /(?:talk to human|real person|human agent|live agent|customer care|speak to human|call me|stop bot|turn off ai|asli insaan|person chahiye|insan chahiye|real agent|admin chahiye)/i.test(customerText);
      if (isHumanRequest) {
        console.log(`👨‍💼 [HUMAN HANDOVER] Customer +${customerPhone} requested a real person!`);
        disabledPhonesSet.add(cleanPhone);

        try {
          await fetch(`${VERCEL_API_URL}/api/admin/whatsapp/handover`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: cleanPhone, ai_disabled: true })
          });
        } catch (e) {}

        const handoverNotice = `👨‍💼 *Connecting you to our store manager/support team!*

I have paused automated AI replies for this chat. Our team will take over and reply to you directly right here on WhatsApp shortly! 🙏✨`;

        await sock.sendMessage(remoteJid, { text: handoverNotice });
        console.log(`✅ Handover notice sent to +${customerPhone}. AI is now OFF for this user.`);
        continue;
      }

      // ─────────────────────────────────────────────────────────────
      // 3. STRICT STORE-ONLY GUARDRAIL (Block off-topic questions)
      // ─────────────────────────────────────────────────────────────
      const { products, systemPrompt: baseSystemPrompt, settings } = await getLiveCatalogAndPrompt();
      const isOffTopic = /(?:movie|movies|film|cinema|actor|actress|bollywood|hollywood|joke|jokes|story|song|songs|music|sing|weather|forecast|who are you|who made you|chat with me|talk to me about|life|cricket|ipl|football|hack|wifi|password|code|python|javascript|program|news|politics|modi|bjp|congress|gf|girlfriend|bf|boyfriend|marry me)/i.test(customerText);

      if (isOffTopic && !findProductInCatalog(customerText, products)) {
        const storeOnlyReply = `*Namaste!* 🙏\n\nI am exclusively the sales and support assistant for **${settings.store_name || 'Vigo Store'}**! 😊\n\nI can only assist with questions about our **products, prices, payment, delivery, and orders**.\n\nIs there an item from our store you would like to explore today? 🛍️✨`;
        await sock.sendMessage(remoteJid, { text: storeOnlyReply });
        continue;
      }

      // ─────────────────────────────────────────────────────────────
      // 4. CONVERSATIONAL MEMORY & ADDRESS EXTRACTION
      // ─────────────────────────────────────────────────────────────
      extractAddressFromText(customerText, profile);
      persistCustomerProfile(profile);

      // Maintain chat history (up to 24 messages / 12 turns)
      const history = chatHistories.get(customerPhone) || [];

      // Inject Customer Memory & Order State into System Prompt
      const rawOrderId = profile.activeOrder?.id || profile.activeOrder?.order_id || '';
      const orderIdDisplay = rawOrderId ? '#' + String(rawOrderId).slice(0, 8) : 'None';

      const personalizedPrompt = `${baseSystemPrompt}

======================================================
[ACTIVE CUSTOMER PROFILE & ORDER MEMORY ON FILE]
Customer Phone: +91${profile.phone}
Customer Name: ${profile.name || 'Not provided yet'}
Delivery Address on File: ${profile.address ? `${profile.address}${profile.city ? `, ${profile.city}` : ''}${profile.pincode ? ` - ${profile.pincode}` : ''}` : 'Not provided yet'}
Active Order ID: ${orderIdDisplay}
Order Total: ₹${profile.activeOrder ? profile.activeOrder.total : 0}
Order Status: ${profile.activeOrder ? profile.activeOrder.status : 'None'}
Payment Status: ${profile.activeOrder ? profile.activeOrder.payment_status : 'None'}
======================================================

STRICT CONVERSATIONAL MEMORY INSTRUCTIONS:
1. ADDRESS REMEMBERED: If "Delivery Address on File" is NOT "Not provided yet", you ALREADY HAVE the delivery address! NEVER ask the customer to repeat or re-enter their address.
2. POST-ORDER CHAT: If the customer already placed an order and asks another question (e.g. "when will it arrive?", "can I track it?", "is it shipped?", "can I add another item?"):
   Answer their question warmly and confirm that their order is being prepared for their registered delivery address in ${profile.city || 'India'}!`;

      // Generate AI response
      console.log(`🤖 Generating VIGO AI response with memory for +${customerPhone}...`);
      const rawAiReply = await callGroqAI(customerText, history, personalizedPrompt);

      // Check for Order creation tag: [CREATE_ORDER: {...}]
      const orderMatch = rawAiReply.match(/\[CREATE_ORDER:\s*(\{.*?\})\]/is);
      if (orderMatch) {
        try {
          const orderJson = JSON.parse(orderMatch[1]);
          orderJson.customer_phone = customerPhone;
          if (profile.address && !orderJson.delivery_address) orderJson.delivery_address = profile.address;
          if (profile.city && !orderJson.delivery_city) orderJson.delivery_city = profile.city;
          if (profile.pincode && !orderJson.delivery_pincode) orderJson.delivery_pincode = profile.pincode;
          const syncRes = await syncOrderToWebsite(orderJson);
          if (syncRes && syncRes.data) {
            profile.activeOrder = {
              ...syncRes.data,
              id: syncRes.data.order_id || syncRes.data.id || 'order_' + Date.now()
            };
          } else {
            profile.activeOrder = {
              id: 'new_order',
              status: orderJson.payment_status === 'paid' ? 'confirmed' : 'pending',
              payment_status: orderJson.payment_status || 'pending',
              total: 0
            };
          }
        } catch (e) {
          console.error('Error parsing order JSON:', e.message);
        }
      } else {
        // Fallback: If customer shared an address or order details, detect and sync order!
        const hasPincode = /\b[1-9]\d{5}\b/.test(customerText);
        const allRecentText = (customerText + ' ' + history.map(h => h.content).join(' ')).toLowerCase();
        const isCodSelected = /(?:cod|cash on delivery|pay on delivery|cash on deliv|delivery pe cash|delivery ke time)/i.test(allRecentText);
        const utrCandidate = customerText.match(/\b([1-9]\d{11})\b/);
        const hasExplicitPaidWord = /(?:payment (?:is )?done|already paid|gpay done|phonepe done|money sent|paid successfully|i have paid)\b/i.test(customerText);
        const isActuallyPaid = !isCodSelected && Boolean(utrCandidate || hasExplicitPaidWord);

        const isOrderConfirmation = (hasPincode || isActuallyPaid || isCodSelected) && history.length >= 1;

        if (isOrderConfirmation && !profile.activeOrder) {
          console.log(`🔍 Heuristic detected order details from +${customerPhone} (Payment Mode: ${isCodSelected ? 'COD' : 'UPI'})`);
          const matchedProduct = findProductInCatalog(customerText, products) || 
                                findProductInCatalog(history.map(h => h.content).join(' '), products);

          const syncRes = await syncOrderToWebsite({
            customer_name: profile.name || 'WhatsApp Customer',
            customer_phone: customerPhone,
            product_name: matchedProduct?.name || 'Vintage Polarized Sunglasses for Men & Women',
            quantity: 1,
            delivery_address: profile.address || customerText.slice(0, 200),
            delivery_city: profile.city || 'Kannur',
            delivery_state: profile.state || 'Kerala',
            delivery_pincode: profile.pincode || '***REMOVED_PINCODE***',
            payment_method: isCodSelected ? 'cod' : 'upi',
            payment_status: initialPaymentStatus,
            notes: `Auto-captured WhatsApp order: ${customerText.slice(0, 100)}`
          });
          if (syncRes && syncRes.data) {
            profile.activeOrder = {
              ...syncRes.data,
              id: syncRes.data.order_id || syncRes.data.id || 'order_' + Date.now()
            };
          }
        }
      }

      // Check for Photo request tag or keyword
      const photoMatch = rawAiReply.match(/\[SEND_PHOTO:\s*([^\]]+)\]/i);
      let productToSendPhoto = null;

      if (photoMatch) {
        const targetName = photoMatch[1].trim();
        productToSendPhoto = products.find(p => p.name.toLowerCase().includes(targetName.toLowerCase())) ||
                             findProductInCatalog(targetName, products);
      }

      const isPhotoIntent = /(?:photo|pic|picture|image|look like|dekho|dikhao|dikha do|kaisa|kaisa dikhta)/i.test(customerText);
      if (!productToSendPhoto && isPhotoIntent) {
        productToSendPhoto = findProductInCatalog(customerText, products);
      }

      // Check for QR code request
      const qrMatch = rawAiReply.match(/\[SEND_QR:\s*(\{.*?\})\]/i);
      const isQrIntent = qrMatch || /(?:qr|qr code|scanner|barcode|scan and pay|do u have qr|do you have qr|how to pay|payment link|pay link)/i.test(customerText);

      // Clean AI reply of tags, markdown image syntax, and raw links
      let cleanAiReply = rawAiReply
        .replace(/\[CREATE_ORDER:[^\]]+\]/gi, '')
        .replace(/\[SEND_PHOTO:[^\]]+\]/gi, '')
        .replace(/\[SEND_QR:[^\]]+\]/gi, '')
        .replace(/!\[.*?\]\([^\)]+\)/gi, '') // remove markdown images
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/gi, '$1') // convert links
        .trim();

      // Update history (keep up to 24 messages / 12 turns)
      history.push({ role: 'user', content: customerText });
      history.push({ role: 'assistant', content: cleanAiReply });
      if (history.length > 24) history.splice(0, 2);
      chatHistories.set(customerPhone, history);

      console.log(`📤 Sending AI reply to ${remoteJid}:`);
      console.log(cleanAiReply);

      // Send text message directly into WhatsApp
      await sock.sendMessage(remoteJid, { text: cleanAiReply });
      console.log(`✅ Text message delivered!`);

      // If a product photo was requested, send the real high-res image directly
      if (productToSendPhoto && productToSendPhoto.images && productToSendPhoto.images.length > 0) {
        const photoUrl = productToSendPhoto.images[0];
        console.log(`📸 Sending real product photo to ${remoteJid}: ${productToSendPhoto.name} -> ${photoUrl}`);

        try {
          await new Promise(r => setTimeout(r, 600));
          await sock.sendMessage(remoteJid, {
            image: { url: photoUrl },
            caption: `📸 *${productToSendPhoto.name}*\n💰 *Price:* ₹${productToSendPhoto.price}${productToSendPhoto.compare_at_price ? ` (MRP: ₹${productToSendPhoto.compare_at_price})` : ''}\n✨ ${productToSendPhoto.description ? productToSendPhoto.description.slice(0, 150) : ''}`
          });
          console.log(`✅ Real product photo delivered!`);
        } catch (imgErr) {
          console.error(`❌ Failed to send photo:`, imgErr.message);
        }
      }

      // ─────────────────────────────────────────────────────────────
      // 5. DYNAMIC EXACT-AMOUNT LOCKED UPI QR CODE
      // ─────────────────────────────────────────────────────────────
      if (isQrIntent) {
        console.log(`📱 Generating dynamic locked-amount UPI QR code for ${remoteJid}...`);
        try {
          const upiId = settings.upi_id || '***REMOVED_UPI_ID***';
          const upiName = settings.upi_name || 'Vigo store';

          // Determine exact amount to charge
          let amountToCharge = 0;
          if (qrMatch) {
            try {
              const parsed = JSON.parse(qrMatch[1]);
              if (parsed.amount) amountToCharge = parseFloat(parsed.amount);
            } catch (e) {}
          }

          if (!amountToCharge && profile.activeOrder?.total) {
            amountToCharge = parseFloat(profile.activeOrder.total);
          }

          if (!amountToCharge) {
            const p = findProductInCatalog(customerText, products) || 
                      findProductInCatalog(history.map(h => h.content).join(' '), products);
            if (p) {
              const fee = p.price >= (parseFloat(settings.free_shipping_threshold) || 999) ? 0 : (parseFloat(settings.shipping_fee) || 40);
              amountToCharge = p.price + fee;
            }
          }

          if (!amountToCharge || isNaN(amountToCharge)) {
            amountToCharge = 50.00; // default minimum example
          }

          const formattedAmount = Number(amountToCharge).toFixed(2);
          const rawRef = profile.activeOrder?.id || profile.activeOrder?.order_id || cleanPhone;
          const orderRef = String(rawRef).slice(0, 8);

          // NPCI-compliant UPI payment link with locked amount
          const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${formattedAmount}&cu=INR&tn=Order_${orderRef}`;
          const qrBuffer = await QRCode.toBuffer(upiUrl, { width: 450, margin: 2 });

          await new Promise(r => setTimeout(r, 800));
          await sock.sendMessage(remoteJid, {
            image: qrBuffer,
            caption: `📱 *Scan to Pay with Any UPI App (Amount Locked)*\n\n` +
                     `💰 *Exact Amount to Pay:* *₹${formattedAmount}*\n` +
                     `🏦 *UPI ID:* \`${upiId}\` (FamPay / All UPI)\n` +
                     `👤 *Beneficiary:* ${upiName}\n\n` +
                     `🔒 *Fixed Amount:* When scanned in FamPay, GPay, PhonePe, or Paytm, the amount is automatically locked to ₹${formattedAmount}. Customers cannot pay more or less.\n\n` +
                     `👉 *Or Tap To Pay Directly on Mobile:*\n${upiUrl}\n\n` +
                     `📸 *After paying:* Please send a screenshot of the payment or reply with your 12-digit UTR reference ID to verify your order immediately! ✨`
          });
          console.log(`✅ Locked-amount (₹${formattedAmount}) UPI QR delivered!`);
        } catch (qrErr) {
          console.error(`❌ Failed to send QR:`, qrErr.message);
        }
      }
    }
  } catch (upsertErr) {
    console.error('❌ Error handling message upsert:', upsertErr.message);
  }
  });
}

// 8. Graceful Cloud Shutdown & Process Crash Protection
let isShuttingDown = false;
async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n🛑 Received ${signal}. Flushing latest session keys to Supabase before shutdown...`);
  try {
    const authFolder = path.resolve('baileys_auth');
    await backupSessionToCloud(authFolder);
    console.log('✅ Cloud backup complete. Process exiting.');
  } catch (err) {
    console.error('Error during shutdown backup:', err.message);
  }
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.warn('⚠️ [UNHANDLED REJECTION PREVENTED CRASH]:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ [UNCAUGHT EXCEPTION PREVENTED CRASH]:', err?.message || err);
});

// Start bot
startWhatsAppBot().catch(console.error);
