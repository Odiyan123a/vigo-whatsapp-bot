import fs from 'fs';
import https from 'https';

const envText = fs.readFileSync('.env.local', 'utf-8');
const env = {};
envText.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value.trim();
  }
});

const SUPABASE_URL = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
const ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function query(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: SUPABASE_URL.hostname,
      port: 443,
      path: `/rest/v1/${path}`,
      method: 'GET',
      headers: {
        'apikey': ANON_KEY,
        'Authorization': `Bearer ${ANON_KEY}`
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch { resolve(data); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function test() {
  console.log("Checking Supabase with Anon key via https module...");
  const products = await query('products?select=id,name,price');
  console.log('Products (count):', Array.isArray(products) ? products.length : products);

  const orders = await query('orders?select=id,total,status');
  console.log('Orders (count):', Array.isArray(orders) ? orders.length : orders);
}

test().catch(console.error);
