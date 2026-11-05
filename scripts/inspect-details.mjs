async function printDetailsData() {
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
    const d = json?.props?.pageProps?.initialState?.product?.details?.data;
    console.log('details.data keys:', Object.keys(d || {}));
    console.log('name:', d?.name);
    console.log('description:', d?.description);
    console.log('price:', d?.price);
    console.log('mrp:', d?.mrp);
    console.log('original_price:', d?.original_price);
    console.log('product_id:', d?.product_id || d?.id);
    console.log('images:', d?.images);
    console.log('catalog_id:', d?.catalog_id);
    console.log('category_name:', d?.category_name || d?.sub_sub_category_name);
    console.log('supplier:', d?.supplier_name);
    console.log('canonical_url:', d?.meta_info?.canonical_url);
    console.log('slug from canonical_url:', d?.meta_info?.canonical_url?.split('/p/')[0]?.split('/').pop());
  }
}

printDetailsData();
