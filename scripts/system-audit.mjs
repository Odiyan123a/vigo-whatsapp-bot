async function runHealthCheck() {
  const endpoints = [
    { name: 'Admin Root', url: 'https://vigostore-admin.vercel.app/' },
    { name: 'Admin Login', url: 'https://vigostore-admin.vercel.app/admin/login' },
    { name: 'API Products', url: 'https://vigostore-admin.vercel.app/api/products' },
    { name: 'API Categories', url: 'https://vigostore-admin.vercel.app/api/categories' },
    { name: 'Supabase Storage Bucket', url: 'https://amcuigaixfgmokxuiouv.supabase.co/storage/v1/object/public/products/test_1793780670648.png' },
    { name: 'Render WhatsApp Bot Status', url: 'https://vigo-whatsapp-bot.onrender.com/status' },
    { name: 'Render WhatsApp Bot Web UI', url: 'https://vigo-whatsapp-bot.onrender.com/' },
    { name: 'Lnk.Bio Store Profile', url: 'https://lnk.bio/VigoStores' }
  ];

  console.log('=== SYSTEM HEALTH AUDIT ===\n');

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, { signal: AbortSignal.timeout(8000) });
      let extra = '';
      if (ep.url.includes('/status')) {
        const json = await res.json().catch(() => ({}));
        extra = `-> connected: ${json.connected}, phone: ${json.phone}`;
      }
      console.log(`[${res.status}] ${ep.name.padEnd(30)} ${ep.url} ${extra}`);
    } catch (e) {
      console.log(`[FAIL] ${ep.name.padEnd(30)} ${ep.url} -> ${e.message}`);
    }
  }

  // Check Database Products count & Categories count
  const SUPABASE_URL = 'https://amcuigaixfgmokxuiouv.supabase.co';
  const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  
  try {
    const pRes = await fetch(`${SUPABASE_URL}/rest/v1/products?select=id,name,price,is_active,images`, {
      headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const prods = await pRes.json();
    console.log(`\n[DB] Total Products in Database: ${prods.length}`);
    prods.slice(0, 5).forEach((p, i) => {
      console.log(`  ${i+1}. ${p.name} - ₹${p.price} (Active: ${p.is_active}, Images: ${p.images?.length || 0})`);
    });

    const cRes = await fetch(`${SUPABASE_URL}/rest/v1/categories?select=id,name`, {
      headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const cats = await cRes.json();
    console.log(`[DB] Total Categories: ${cats.length} (${cats.map(c => c.name).join(', ')})`);

    const sRes = await fetch(`${SUPABASE_URL}/rest/v1/store_settings?select=key,value`, {
      headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const settings = await sRes.json();
    console.log(`[DB] Store Settings configured: ${settings.length} keys`);
  } catch (err) {
    console.log('[DB ERROR]:', err.message);
  }
}

runHealthCheck();
