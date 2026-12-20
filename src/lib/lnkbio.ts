/* ===================================================================
   Lnk.Bio API Automation Library
   Auto-publishes products and WhatsApp order links to Lnk.Bio
   =================================================================== */

import type { Product } from '@/types';
import { formatPrice } from '@/lib/utils';

interface LnkBioTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface LnkBioLinkResponse {
  status: boolean;
  data?: {
    id: number;
    url: string;
  };
  errors?: Array<{ message: string }>;
}

/** Get access token using client credentials grant */
export async function getLnkBioAccessToken(): Promise<string> {
  const clientId = process.env.LNKBIO_CLIENT_ID;
  const clientSecret = process.env.LNKBIO_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Lnk.Bio client credentials not configured');
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch('https://lnk.bio/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to authenticate with Lnk.Bio: ${res.status} ${text}`);
  }

  const data = (await res.json()) as LnkBioTokenResponse;
  return data.access_token;
}

/** Publish a single product to Lnk.Bio with its WhatsApp order link */
export async function publishProductToLnkBio(product: Product): Promise<LnkBioLinkResponse> {
  const token = await getLnkBioAccessToken();
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (!whatsappNumber) throw new Error('NEXT_PUBLIC_WHATSAPP_NUMBER is not configured');

  const orderText = encodeURIComponent(
    `Hi VIGO STORE! I want to order:\n🛍️ *${product.name}*\n💰 Price: ${formatPrice(product.price)}\n\nPlease share delivery details.`
  );
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${orderText}`;

  const params = new URLSearchParams();
  params.append('title', `${product.name} (${formatPrice(product.price)})`);
  params.append('link', whatsappUrl);

  if (product.images && product.images.length > 0) {
    params.append('image', product.images[0]);
  }

  const res = await fetch('https://lnk.bio/oauth/v1/lnk/add', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
    body: params.toString(),
  });

  return (await res.json()) as LnkBioLinkResponse;
}
