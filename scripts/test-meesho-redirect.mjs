async function testRedirect() {
  const shortUrl = 'https://www.meesho.com/s/p/4kbu7a?utm_source=s_cc';

  // Test 1: fetch with redirect: 'manual'
  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1'
      }
    });
    console.log('iPhone UA status:', res.status, 'Location:', res.headers.get('location'));
  } catch (e) {
    console.log('iPhone UA err:', e.message);
  }

  // Test 2: curl-like or Googlebot
  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
      }
    });
    console.log('Googlebot status:', res.status, 'Location:', res.headers.get('location'));
    if (res.status === 200) {
      const text = await res.text();
      console.log('Googlebot text length:', text.length, 'Contains dermatouch:', text.includes('dermatouch') || text.includes('Kojic'));
    }
  } catch (e) {
    console.log('Googlebot err:', e.message);
  }

  // Test 3: Bingbot
  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'
      }
    });
    console.log('Bingbot status:', res.status);
    if (res.status === 200) {
      const text = await res.text();
      console.log('Bingbot text length:', text.length, 'Contains dermatouch:', text.toLowerCase().includes('dermatouch'));
    }
  } catch (e) {
    console.log('Bingbot err:', e.message);
  }
}

testRedirect();
