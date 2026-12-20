/* ===================================================================
   API — /api/admin/upload
   POST : Upload images to Supabase Storage ('products' bucket)
          Supports both:
          1. Direct multipart file uploads from local PC/phone
          2. Remote image URLs (downloads & stores permanently in Supabase)
   =================================================================== */

import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';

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

    const contentType = request.headers.get('content-type') || '';

    // ─────────────────────────────────────────────────────────────
    // 1. Direct Multi-Part File Upload from Local Device (PC/Phone)
    // ─────────────────────────────────────────────────────────────
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const files = formData.getAll('file') as File[];

      if (!files || files.length === 0) {
        return NextResponse.json({ success: false, error: 'No files provided' }, { status: 400 });
      }

      const uploadedUrls: string[] = [];

      for (const file of files) {
        if (!file || typeof file.arrayBuffer !== 'function') continue;
        const arrayBuf = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);

        const cleanName = (file.name || 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
        const ext = cleanName.split('.').pop() || 'jpg';
        const uniqueFileName = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

        const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/products/${uniqueFileName}`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': file.type || 'image/jpeg'
          },
          body: buffer
        });

        if (!uploadRes.ok) {
          const errText = await uploadRes.text();
          console.error('[STORAGE UPLOAD ERROR]:', errText);
          throw new Error(`Failed to upload to storage: ${uploadRes.statusText}`);
        }

        const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/products/${uniqueFileName}`;
        uploadedUrls.push(publicUrl);
      }

      return NextResponse.json({
        success: true,
        url: uploadedUrls[0],
        urls: uploadedUrls,
        message: `Successfully uploaded ${uploadedUrls.length} image(s) to permanent storage.`
      });
    }

    // ─────────────────────────────────────────────────────────────
    // 2. Download Remote URL & Save to Supabase Storage (e.g. Meesho)
    // ─────────────────────────────────────────────────────────────
    const body = await request.json().catch(() => ({}));
    const targetUrls: string[] = body.urls || (body.url ? [body.url] : []);

    if (targetUrls.length === 0) {
      return NextResponse.json({ success: false, error: 'No URLs or files provided' }, { status: 400 });
    }

    const savedUrls: string[] = [];

    for (let i = 0; i < targetUrls.length; i++) {
      const remoteUrl = targetUrls[i];
      if (!remoteUrl || !remoteUrl.startsWith('http')) continue;

      try {
        const imgRes = await fetch(remoteUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });

        if (!imgRes.ok) continue;

        const arrayBuf = await imgRes.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const mimeType = imgRes.headers.get('content-type') || 'image/jpeg';
        const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';

        const uniqueFileName = `scraped_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}.${ext}`;

        const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/products/${uniqueFileName}`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': mimeType
          },
          body: buffer
        });

        if (uploadRes.ok) {
          const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/products/${uniqueFileName}`;
          savedUrls.push(publicUrl);
        }
      } catch (err: any) {
        console.warn(`[UPLOAD SCRAPED IMG ERROR] for ${remoteUrl}:`, err.message);
      }
    }

    return NextResponse.json({
      success: true,
      url: savedUrls[0] || targetUrls[0],
      urls: savedUrls.length > 0 ? savedUrls : targetUrls,
      count: savedUrls.length
    });
  } catch (err: any) {
    console.error('Upload API error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal upload error' },
      { status: 500 }
    );
  }
}
