async function testAllRoutes() {
  const base = 'https://vigostore-admin.vercel.app';
  console.log(`Testing all API routes on ${base}...\n`);

  const tests = [
    { name: 'GET /api/products', method: 'GET', url: `${base}/api/products` },
    { name: 'GET /api/categories', method: 'GET', url: `${base}/api/categories` },
    { name: 'GET /api/settings', method: 'GET', url: `${base}/api/settings` },
    { name: 'GET /api/bot/ping', method: 'GET', url: `${base}/api/bot/ping` },
    {
      name: 'GET /api/admin/settings (authenticated)',
      method: 'GET',
      url: `${base}/api/admin/settings`,
      headers: { 'Cookie': 'admin_demo_session=true' }
    },
    {
      name: 'POST /api/ai/scrape (Meesho test)',
      method: 'POST',
      url: `${base}/api/ai/scrape`,
      headers: { 'Content-Type': 'application/json', 'Cookie': 'admin_demo_session=true' },
      body: JSON.stringify({ url: 'https://www.meesho.com/s/p/4kbu7a' })
    },
    {
      name: 'POST /api/admin/upload (JSON remote test)',
      method: 'POST',
      url: `${base}/api/admin/upload`,
      headers: { 'Content-Type': 'application/json', 'Cookie': 'admin_demo_session=true' },
      body: JSON.stringify({ url: 'https://images.meesho.com/images/products/276009382/dl7u2_512.jpg' })
    }
  ];

  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    try {
      const res = await fetch(t.url, {
        method: t.method,
        headers: t.headers || {},
        body: t.body,
        signal: AbortSignal.timeout(15000)
      });

      const text = await res.text();
      let isOk = res.status >= 200 && res.status < 400;
      let json = null;
      try { json = JSON.parse(text); } catch {}

      if (isOk) {
        console.log(`✅ [${res.status}] ${t.name} -> SUCCESS`);
        passed++;
      } else {
        console.error(`❌ [${res.status}] ${t.name} -> FAILED: ${text.slice(0, 150)}`);
        failed++;
      }
    } catch (e) {
      console.error(`❌ [EXCEPTION] ${t.name} -> ${e.message}`);
      failed++;
    }
  }

  console.log(`\n========================================`);
  console.log(`API TEST RESULTS: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================`);

  if (failed > 0) process.exit(1);
}

testAllRoutes();
