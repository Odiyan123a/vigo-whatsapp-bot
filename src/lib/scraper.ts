/* ===================================================================
   VIGO STORE — Smart Product Link Scraper & Metadata Extractor
   Handles Meesho, Amazon, Flipkart, and generic e-commerce URLs.
   =================================================================== */

import dns from 'node:dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

export interface ScrapedProduct {
  name: string;
  description: string;
  price: number | null;
  compare_at_price: number | null;
  images: string[];
  attributes: Record<string, string>;
  source_url: string;
  platform: 'meesho' | 'amazon' | 'flipkart' | 'generic';
  meesho_product_id?: string;
  category_hint?: string;
}

/**
 * Extracts product details from an e-commerce URL.
 */
export async function scrapeProductDetails(rawUrl: string): Promise<ScrapedProduct> {
  const url = rawUrl.trim();
  let platform: ScrapedProduct['platform'] = 'generic';

  if (url.includes('meesho.com')) platform = 'meesho';
  else if (url.includes('amazon.')) platform = 'amazon';
  else if (url.includes('flipkart.com')) platform = 'flipkart';

  // Fallback metadata extracted from URL structure (especially useful for Meesho slugs)
  const slugFallback = extractDetailsFromUrlSlug(url, platform);

  let html = '';
  try {
    // 1. Try fetch with mobile user-agent (bypasses Akamai/Cloudflare bot blockers on Meesho)
    const userAgent =
      platform === 'meesho' || url.includes('meesho.com')
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1'
        : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

    const res = await fetch(url, {
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
      next: { revalidate: 0 },
    });

    if (res.ok) {
      html = await res.text();
    } else {
      // 2. Try lightweight CORS proxy if direct fetch failed
      try {
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
        const pRes = await fetch(proxyUrl, { signal: AbortSignal.timeout(6000) });
        if (pRes.ok) {
          const pData = await pRes.json();
          html = pData.contents || '';
        }
      } catch {
        // Ignore proxy timeout
      }
    }
  } catch (err: unknown) {
    console.warn('[SCRAPER] Direct fetch failed, utilizing slug parser:', (err as Error).message);
  }

  // If HTML was obtained, parse OpenGraph, JSON-LD, and Next.js data
  if (html && html.length > 500) {
    // Check if canonical URL provides a better slug (e.g. for Meesho /s/p/ short links)
    const canonicalMatch = html.match(/<link rel=["']canonical["'] href=["']([^"']+)["']/i);
    const resolvedUrl = canonicalMatch?.[1] || url;
    const resolvedSlugFallback = extractDetailsFromUrlSlug(resolvedUrl, platform);

    const parsed = parseProductHtml(html, resolvedUrl, platform);
    return {
      name: parsed.name || resolvedSlugFallback.name || slugFallback.name,
      description: parsed.description || resolvedSlugFallback.description || slugFallback.description,
      price: parsed.price || resolvedSlugFallback.price || slugFallback.price,
      compare_at_price: parsed.compare_at_price || resolvedSlugFallback.compare_at_price || slugFallback.compare_at_price,
      images: parsed.images.length > 0 ? parsed.images : (resolvedSlugFallback.images.length > 0 ? resolvedSlugFallback.images : slugFallback.images),
      attributes: { ...slugFallback.attributes, ...resolvedSlugFallback.attributes, ...parsed.attributes },
      source_url: url,
      platform,
      meesho_product_id: parsed.meesho_product_id || resolvedSlugFallback.meesho_product_id || slugFallback.meesho_product_id,
      category_hint: parsed.category_hint || resolvedSlugFallback.category_hint || slugFallback.category_hint,
    };
  }

  // Otherwise return the intelligent slug parsed details
  return {
    ...slugFallback,
    source_url: url,
    platform,
  };
}

/**
 * Parses raw HTML using regex for Next.js __NEXT_DATA__, OpenGraph, JSON-LD, and image carousels
 */
function parseProductHtml(html: string, url: string, platform: string) {
  let name = '';
  let description = '';
  let price: number | null = null;
  let compare_at_price: number | null = null;
  const images: string[] = [];
  const attributes: Record<string, string> = {};
  let meesho_product_id = '';
  let category_hint = '';

  // 1. Check for Next.js __NEXT_DATA__
  try {
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
    if (nextDataMatch) {
      const nextJson = JSON.parse(nextDataMatch[1]);
      const pageProps = nextJson?.props?.pageProps;
      if (pageProps) {
        // Deep search or direct property lookup (Meesho uses initialState.product.details.data)
        const prod =
          pageProps.initialState?.product?.details?.data ||
          pageProps.initialState?.product?.details ||
          pageProps.product ||
          pageProps.data;
        if (prod) {
          if (prod.name || prod.title) name = cleanTitle(String(prod.name || prod.title));
          if (prod.description) description = String(prod.description).trim();
          if (prod.price) price = Number(prod.price);
          if (prod.original_price || prod.mrp) compare_at_price = Number(prod.original_price || prod.mrp);
          if (prod.product_id || prod.id || prod.original_product_id) {
            meesho_product_id = String(prod.product_id || prod.id || prod.original_product_id);
          }
          if (prod.category_name || prod.sub_sub_category_name) {
            category_hint = String(prod.category_name || prod.sub_sub_category_name);
          }
          if (Array.isArray(prod.images)) {
            prod.images.forEach((img: any) => {
              const u = typeof img === 'string' ? img : (img?.url || img?.src);
              if (u && typeof u === 'string' && u.startsWith('http') && !images.includes(u)) {
                images.push(u);
              }
            });
          }
        }
      }
    }
  } catch {
    // Continue if __NEXT_DATA__ parse fails
  }

  // 2. JSON-LD structured data
  try {
    const jsonLdRegex = /<script type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;
    while ((match = jsonLdRegex.exec(html)) !== null) {
      try {
        const data = JSON.parse(match[1]);
        const item = data['@type'] === 'Product' ? data : (Array.isArray(data['@graph']) ? data['@graph'].find((x: Record<string, unknown>) => x['@type'] === 'Product') : null);
        if (item) {
          if (!name && item.name) name = String(item.name).trim();
          if (!description && item.description) description = String(item.description).trim();
          if (item.image) {
            if (Array.isArray(item.image)) {
              item.image.forEach((img: any) => {
                const u = String(img);
                if (u.startsWith('http') && !images.includes(u)) images.push(u);
              });
            } else if (String(item.image).startsWith('http') && !images.includes(String(item.image))) {
              images.push(String(item.image));
            }
          }
          if (item.offers) {
            const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
            if (offer?.price && !price) price = parseFloat(offer.price);
            if (offer?.priceSpecification?.price && !compare_at_price) {
              compare_at_price = parseFloat(offer.priceSpecification.price);
            }
          }
          if (item.sku && !meesho_product_id) meesho_product_id = String(item.sku);
        }
      } catch {
        // Skip invalid JSON-LD block
      }
    }
  } catch {
    // Continue
  }

  // 3. OpenGraph Meta Tags
  if (!name) {
    const ogTitle = html.match(/<meta property=["']og:title["'] content=["']([^"']+)["']/i);
    if (ogTitle) name = cleanTitle(ogTitle[1]);
  }
  if (!name) {
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleTag) name = cleanTitle(titleTag[1]);
  }

  if (!description) {
    const ogDesc = html.match(/<meta property=["']og:description["'] content=["']([^"']+)["']/i) ||
                   html.match(/<meta name=["']description["'] content=["']([^"']+)["']/i);
    if (ogDesc) description = ogDesc[1].trim();
  }

  const ogImage = html.match(/<meta property=["']og:image["'] content=["']([^"']+)["']/i);
  if (ogImage && ogImage[1].startsWith('http') && !images.includes(ogImage[1])) {
    images.unshift(ogImage[1]);
  }

  // 4. Scan specifically for Meesho product images (images.meesho.com)
  const meeshoImgRegex = /https?:\/\/images\.meesho\.com\/images\/products\/[0-9a-zA-Z_\/-]+\.(?:jpg|jpeg|png|webp|avif)/gi;
  let mMatch: RegExpExecArray | null;
  while ((mMatch = meeshoImgRegex.exec(html)) !== null) {
    const src = mMatch[0];
    if (!images.includes(src) && images.length < 8) {
      images.push(src);
    }
  }

  // 5. Scan for high-res product images generally
  const imgRegex = /<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    const src = imgMatch[1];
    if (!/(icon|logo|badge|avatar|star|rating|svg|pixel|placeholder)/i.test(src) && src.length < 350) {
      if (!images.includes(src) && images.length < 8) {
        images.push(src);
      }
    }
  }

  // 6. Scan for prices if not found
  if (!price) {
    const priceMatch = html.match(/₹\s*([0-9,]+(?:\.[0-9]{2})?)/);
    if (priceMatch) {
      const parsedPrice = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (parsedPrice > 10 && parsedPrice < 100000) {
        price = parsedPrice;
      }
    }
  }

  if (meesho_product_id) {
    attributes['Meesho Product Code'] = meesho_product_id;
  }

  return { name, description, price, compare_at_price, images, attributes, meesho_product_id, category_hint };
}

/**
 * Parses meaningful product name and code from URL slug
 * e.g. https://www.meesho.com/vintage-polarized-sunglasses-for-men/p/1yqtzp
 */
function extractDetailsFromUrlSlug(url: string, platform: string) {
  try {
    const parsedUrl = new URL(url);
    const path = parsedUrl.pathname;
    const parts = path.split('/').filter(Boolean);

    let name = 'Imported Meesho Product';
    let productId = '';

    const pIndex = parts.indexOf('p');
    if (pIndex > 0) {
      const slug = parts[pIndex - 1];
      if (slug && slug !== 's' && slug.length > 2) {
        name = slug
          .replace(/[-_]/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim();
      }
      productId = parts[pIndex + 1] || '';
    } else if (parts.length > 0) {
      const last = parts[parts.length - 1];
      name = last
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim();
    }

    const description = `Premium quality ${name}. Sourced directly for unbeatable durability, comfort, and everyday style. Packaged with care by VIGO STORE.`;
    const attributes: Record<string, string> = productId ? { 'Meesho Product Code': productId } : {};

    return {
      name,
      description,
      price: null,
      compare_at_price: null,
      images: [] as string[],
      attributes,
      meesho_product_id: productId || undefined,
      category_hint: undefined,
    };
  } catch {
    return {
      name: 'New E-commerce Product',
      description: 'Exclusive product available on VIGO STORE.',
      price: null,
      compare_at_price: null,
      images: [] as string[],
      attributes: {} as Record<string, string>,
      meesho_product_id: undefined,
      category_hint: undefined,
    };
  }
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\s*\|\s*Meesho.*$/i, '')
    .replace(/\s*\|\s*Amazon.*$/i, '')
    .replace(/\s*\|\s*Flipkart.*$/i, '')
    .replace(/^Buy\s+/i, '')
    .replace(/\s+Online at Best Price.*$/i, '')
    .trim();
}
