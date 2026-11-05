async function testFetch() {
  const code = '4kbu7a';
  
  // Method 1: Google CSE or DuckDuckGo
  try {
    const q = `site:meesho.com "${code}"`;
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    console.log('DDG status:', res.status);
    const html = await res.text();
    console.log('DDG HTML length:', html.length);
    const titles = [...html.matchAll(/class="result__title">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
    console.log('DDG Titles:', titles);
    const snippets = [...html.matchAll(/class="result__snippet[^"]*">([\s\S]*?)<\/a>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
    console.log('DDG Snippets:', snippets);
    const urls = [...html.matchAll(/class="result__url"[^>]*>([\s\S]*?)<\/a>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
    console.log('DDG URLs:', urls);
  } catch (e) {
    console.log('DDG error:', e.message);
  }

  // Method 2: Meesho Mobile App Headers / GraphQL API
  try {
    // Meesho mobile app or supplier api
    const mRes = await fetch(`https://meesho.com/api/v1/products/${code}`, {
      headers: {
        'User-Agent': 'MeeshoApp/14.8.0 (Android; 13; en_IN)',
        'Accept': 'application/json'
      }
    });
    console.log('Meesho API status:', mRes.status);
    if (mRes.ok) {
      const data = await mRes.json();
      console.log('Meesho API data:', data);
    }
  } catch (e) {
    console.log('Meesho API error:', e.message);
  }
}

testFetch();
