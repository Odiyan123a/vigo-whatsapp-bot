async function testUpdatedScraper() {
  const url = 'https://www.meesho.com/s/p/4kbu7a?utm_source=s_cc';

  const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1';
  const res = await fetch(url, {
    headers: {
      'User-Agent': userAgent,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-IN,en;q=0.9',
    }
  });

  const html = await res.text();
  console.log('Fetch status:', res.status, 'HTML len:', html.length);

  let name = '';
  let description = '';
  let price = null;
  let compare_at_price = null;
  const images = [];
  let meesho_product_id = '';

  const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
  if (nextDataMatch) {
    const nextJson = JSON.parse(nextDataMatch[1]);
    const pageProps = nextJson?.props?.pageProps;
    const prod = pageProps?.initialState?.product?.details?.data || pageProps?.product || pageProps?.initialState?.product?.details || pageProps?.data;
    if (prod) {
      if (prod.name || prod.title) name = String(prod.name || prod.title).trim();
      if (prod.description) description = String(prod.description).trim();
      if (prod.price) price = Number(prod.price);
      if (prod.original_price || prod.mrp) compare_at_price = Number(prod.original_price || prod.mrp);
      if (prod.product_id || prod.id) meesho_product_id = String(prod.product_id || prod.id);

      if (Array.isArray(prod.images)) {
        prod.images.forEach(img => {
          const u = typeof img === 'string' ? img : (img?.url || img?.src);
          if (u && typeof u === 'string' && u.startsWith('http') && !images.includes(u)) {
            images.push(u);
          }
        });
      }
    }
  }

  console.log('EXTRACTED RESULT:');
  console.log('Name:', name);
  console.log('Description:', description.slice(0, 100) + '...');
  console.log('Price:', price);
  console.log('Compare at price:', compare_at_price);
  console.log('Meesho product ID:', meesho_product_id);
  console.log('Images count:', images.length);
  console.log('Images:', images);
}

testUpdatedScraper();
