async function inspectInitialState() {
  const shortUrl = 'https://www.meesho.com/s/p/4kbu7a?utm_source=s_cc';
  const res = await fetch(shortUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-IN,en;q=0.9',
    }
  });

  const text = await res.text();
  const nextData = text.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
  if (nextData) {
    const json = JSON.parse(nextData[1]);
    const init = json?.props?.pageProps?.initialState;
    console.log('initialState keys:', Object.keys(init || {}));
    if (init?.product) {
      console.log('product keys:', Object.keys(init.product));
      console.log('details:', JSON.stringify(init.product.details || init.product.productDetails || init.product, null, 2).slice(0, 1500));
    }
  }
}

inspectInitialState();
