async function testIPhoneContent() {
  const shortUrl = 'https://www.meesho.com/s/p/4kbu7a?utm_source=s_cc';
  const res = await fetch(shortUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-IN,en;q=0.9',
    }
  });

  console.log('iPhone status:', res.status);
  const text = await res.text();
  console.log('Length:', text.length);
  console.log('Title match:', text.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]);
  console.log('OG title:', text.match(/<meta property="og:title" content="([^"]+)"/i)?.[1]);
  console.log('OG description:', text.match(/<meta property="og:description" content="([^"]+)"/i)?.[1]);
  console.log('OG image:', text.match(/<meta property="og:image" content="([^"]+)"/i)?.[1]);

  const images = [...text.matchAll(/https:\/\/images\.meesho\.com\/images\/products\/[0-9a-zA-Z_\/-]+\.(?:jpg|jpeg|png|webp)/gi)].map(m => m[0]);
  console.log('Meesho Images found:', images.length, images.slice(0, 3));

  // Check NEXT_DATA
  const nextData = text.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
  if (nextData) {
    try {
      const json = JSON.parse(nextData[1]);
      console.log('NEXT_DATA keys:', Object.keys(json?.props?.pageProps || {}));
      console.log('Product in nextData:', !!json?.props?.pageProps?.product || !!json?.props?.pageProps?.initialState);
      const str = JSON.stringify(json?.props?.pageProps);
      console.log('Price matches in props:', str.match(/price["':\s]+([0-9.]+)/gi));
    } catch(e) {
      console.log('Error parsing NEXT_DATA:', e.message);
    }
  }
}

testIPhoneContent();
