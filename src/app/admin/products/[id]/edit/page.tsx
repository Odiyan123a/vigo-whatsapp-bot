'use client';

/* ===================================================================
   Admin — Edit Product Page
   =================================================================== */

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, AlertCircle } from 'lucide-react';
import ProductForm from '@/components/admin/ProductForm';
import { createClient } from '@/lib/supabase/client';
import type { Product } from '@/types';

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const supabase = createClient();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch(`/api/products?id=${id}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load product');
        setProduct(json.data);
      } catch (err: unknown) {
        setError((err as Error).message || 'Failed to load product');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500 mb-2" />
        <h2 className="text-lg font-bold text-rose-800">Product Not Found</h2>
        <p className="mt-1 text-sm text-rose-600">{error || 'Could not find the requested product.'}</p>
        <button
          onClick={() => router.push('/admin/products')}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Products
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-2">
      <ProductForm product={product} />
    </div>
  );
}
