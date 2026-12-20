/* ===================================================================
   API — /api/ai/scrape
   POST : Scrape product information from a link (Meesho, Amazon, etc.)
          and automatically download & store all images into Supabase Storage
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';
import { scrapeProductDetails } from '@/lib/scraper';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '') as string;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY as string;

export async function POST(request: NextRequest) {
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { success: false, error: 'Supabase storage is not configured' },
        { status: 503 }
      );
    }
    const auth = await checkAdminAuth(request);
    if (!auth.authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { url } = await request.json();
    if (!url || typeof url !== 'string') {
      return NextResponse.json({ success: false, error: 'URL is required' }, { status: 400 });
    }

    const scraped = await scrapeProductDetails(url);

    // Download & upload images directly to our Supabase Storage bucket 'products'
    if (scraped.images && scraped.images.length > 0) {
      const permanentImages: string[] = [];

      for (let i = 0; i < scraped.images.length; i++) {
        const imgUrl = scraped.images[i];
        if (!imgUrl || !imgUrl.startsWith('http')) continue;

        try {
          const imgRes = await fetch(imgUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
            signal: AbortSignal.timeout(8000)
          });

          if (imgRes.ok) {
            const arrayBuf = await imgRes.arrayBuffer();
            const buffer = Buffer.from(arrayBuf);
            const mimeType = imgRes.headers.get('content-type') || 'image/jpeg';
            const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';

            const uniqueName = `meesho_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}.${ext}`;

            const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/products/${uniqueName}`, {
              method: 'POST',
              headers: {
                'apikey': SUPABASE_SERVICE_ROLE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                'Content-Type': mimeType
              },
              body: buffer
            });

            if (uploadRes.ok) {
              const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/products/${uniqueName}`;
              permanentImages.push(publicUrl);
              continue;
            }
          }
        } catch (err: any) {
          console.warn(`[SCRAPE IMG PERMANENT SAVE FAIL]:`, err.message);
        }

        // Fallback to original URL if upload fails
        permanentImages.push(imgUrl);
      }

      if (permanentImages.length > 0) {
        scraped.images = permanentImages;
      }
    }

    return NextResponse.json({
      success: true,
      data: scraped,
    });
  } catch (err: any) {
    console.error('Scrape API error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Scraping failed' },
      { status: 500 }
    );
  }
}
