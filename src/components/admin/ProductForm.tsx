'use client';

/* ===================================================================
   ProductForm — Add / Edit product form
   Enhanced with:
   1. AI Meesho & E-commerce 1-Click Auto-Fill (titles, prices, specs)
   2. Direct Device File Upload to Supabase Storage ('products' bucket)
   3. Drag & Drop Image Uploader with Cover Image selector
   =================================================================== */

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Product, Category, Supplier } from '@/types';
import { slugify, formatPrice } from '@/lib/utils';
import {
  Save,
  Loader2,
  Plus,
  Trash2,
  ArrowLeft,
  CheckCircle,
  XCircle,
  ImageIcon,
  Sparkles,
  UploadCloud,
  Star,
  ExternalLink,
  Link as LinkIcon,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

interface ProductFormProps {
  product?: Product;
}

export default function ProductForm({ product }: ProductFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const isEdit = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // AI Scraper State
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeStatus, setScrapeStatus] = useState('');

  // Storage Upload State
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [showManualUrl, setShowManualUrl] = useState(false);

  // Form state
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState(product?.price?.toString() ?? '');
  const [compareAtPrice, setCompareAtPrice] = useState(
    product?.compare_at_price?.toString() ?? ''
  );
  const [categoryId, setCategoryId] = useState(product?.category_id ?? '');
  const [stockQty, setStockQty] = useState(product?.stock_qty?.toString() ?? '10');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [supplierId, setSupplierId] = useState(product?.supplier_id ?? '');
  const [meeshoProductId, setMeeshoProductId] = useState(product?.meesho_product_id ?? '');
  const [meeshoBaseCost, setMeeshoBaseCost] = useState(
    product?.meesho_base_cost?.toString() ?? ''
  );
  const [images, setImages] = useState<string[]>(
    product?.images && product.images.length > 0 ? product.images : []
  );
  const [isActive, setIsActive] = useState(product?.is_active ?? true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catRes, supRes] = await Promise.all([
          fetch('/api/categories').then((r) => r.json()).catch(() => ({ data: [] })),
          fetch('/api/admin/suppliers').then((r) => r.json()).catch(() => ({ data: [] })),
        ]);
        if (catRes.data) setCategories(catRes.data);
        if (supRes.data) setSuppliers(supRes.data);
      } catch (err) {
        console.error('Failed to load categories/suppliers:', err);
      }
    };
    fetchData();
  }, []);

  // ─────────────────────────────────────────────────────────────
  // 1. AI Auto-Fill via Meesho / E-Commerce Link
  // ─────────────────────────────────────────────────────────────
  const handleAiScrape = async () => {
    if (!scrapeUrl.trim()) {
      setMessage({ type: 'error', text: 'Please paste a Meesho or product URL first.' });
      return;
    }

    try {
      setScraping(true);
      setMessage(null);
      setScrapeStatus('Scraping product details & fetching images...');

      const res = await fetch('/api/ai/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scrapeUrl.trim() }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to auto-extract product details');
      }

      const d = json.data;
      setScrapeStatus('Saving images permanently to Supabase Storage...');

      // Auto-fill fields
      if (d.name) setName(d.name);
      if (d.description) setDescription(d.description);

      if (d.price) {
        // Base cost from Meesho
        setMeeshoBaseCost(String(d.price));
        // If price is low, set a healthy retail price (e.g. 25-40% markup or rounded)
        const suggestedRetail = Math.round(d.price * 1.35 / 10) * 10;
        setPrice(String(suggestedRetail));
      }

      if (d.compare_at_price) {
        setCompareAtPrice(String(d.compare_at_price));
      } else if (d.price) {
        setCompareAtPrice(String(Math.round(d.price * 1.8 / 10) * 10));
      }

      if (d.meesho_product_id) {
        setMeeshoProductId(d.meesho_product_id);
        if (!sku) setSku(`VG-${d.meesho_product_id}`);
      }

      // Auto-select category if matching hint found
      if (d.category_hint && categories.length > 0) {
        const hint = d.category_hint.toLowerCase();
        const matched = categories.find(
          (c) => hint.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(hint)
        );
        if (matched) setCategoryId(matched.id);
      }

      // Update images with permanent Supabase URLs
      if (Array.isArray(d.images) && d.images.length > 0) {
        const validImgs = d.images.filter((img: string) => typeof img === 'string' && img.trim());
        setImages((prev) => {
          const combined = [...validImgs, ...prev.filter((p) => !validImgs.includes(p))];
          return combined;
        });
      }

      setMessage({
        type: 'success',
        text: `✨ Successfully imported "${d.name}" with ${d.images?.length || 0} image(s) stored in Supabase Storage!`,
      });
      setScrapeUrl('');
    } catch (err: unknown) {
      const e = err as Error;
      setMessage({ type: 'error', text: e.message || 'Scraping failed.' });
    } finally {
      setScraping(false);
      setScrapeStatus('');
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. Direct Device File Upload (PC / Mobile) to Supabase Storage
  // ─────────────────────────────────────────────────────────────
  const uploadFilesToStorage = async (files: FileList | File[]) => {
    const fileList = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileList.length === 0) {
      alert('Please select valid image files (JPG, PNG, WebP).');
      return;
    }

    try {
      setUploadingFiles(true);
      setMessage(null);

      const formData = new FormData();
      fileList.forEach((file) => formData.append('file', file));

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Upload failed');
      }

      const newUrls: string[] = json.urls || (json.url ? [json.url] : []);
      if (newUrls.length > 0) {
        setImages((prev) => [...prev.filter(Boolean), ...newUrls]);
        setMessage({
          type: 'success',
          text: `☁️ Uploaded ${newUrls.length} image(s) to permanent Supabase Storage!`,
        });
      }
    } catch (err: unknown) {
      const e = err as Error;
      setMessage({ type: 'error', text: `Storage Upload Error: ${e.message}` });
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadFilesToStorage(e.dataTransfer.files);
    }
  };

  const handleAddManualUrl = async () => {
    const raw = manualUrlInput.trim();
    if (!raw) return;

    // Check if the user wants it saved to Supabase storage immediately
    try {
      setUploadingFiles(true);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const json = await res.json();
      if (json.success && json.url) {
        setImages((prev) => [...prev, json.url]);
      } else {
        setImages((prev) => [...prev, raw]);
      }
      setManualUrlInput('');
      setShowManualUrl(false);
    } catch {
      setImages((prev) => [...prev, raw]);
      setManualUrlInput('');
      setShowManualUrl(false);
    } finally {
      setUploadingFiles(false);
    }
  };

  const removeImage = (indexToRemove: number) => {
    setImages(images.filter((_, idx) => idx !== indexToRemove));
  };

  const setAsCover = (indexToCover: number) => {
    if (indexToCover === 0) return;
    const target = images[indexToCover];
    const rest = images.filter((_, idx) => idx !== indexToCover);
    setImages([target, ...rest]);
  };

  // ─────────────────────────────────────────────────────────────
  // 3. Form Submit
  // ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!name.trim()) {
      setMessage({ type: 'error', text: 'Product name is required.' });
      return;
    }
    if (!price || Number(price) <= 0) {
      setMessage({ type: 'error', text: 'Price must be greater than 0.' });
      return;
    }

    setSaving(true);

    const body = {
      name: name.trim(),
      slug: slugify(name.trim()),
      description: description.trim() || null,
      price: Number(price),
      compare_at_price: compareAtPrice ? Number(compareAtPrice) : null,
      category_id: categoryId || null,
      stock_qty: Number(stockQty),
      sku: sku.trim() || null,
      supplier_id: supplierId || null,
      meesho_product_id: meeshoProductId.trim() || null,
      meesho_base_cost: meeshoBaseCost ? Number(meeshoBaseCost) : null,
      images: images.filter((img) => img && img.trim() !== ''),
      is_active: isActive,
    };

    try {
      const url = isEdit ? `/api/products?id=${product!.id}` : '/api/products';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save product');
      }

      setMessage({
        type: 'success',
        text: isEdit ? 'Product updated successfully!' : 'Product created successfully!',
      });

      if (!isEdit) {
        setTimeout(() => router.push('/admin/products'), 1200);
      }
    } catch (err: unknown) {
      const e = err as Error;
      setMessage({
        type: 'error',
        text: e.message || 'Something went wrong.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/products"
          className="rounded-lg p-2 text-vigo-gray-500 hover:bg-vigo-gray-100 hover:text-vigo-gray-700 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-vigo-gray-900">
            {isEdit ? 'Edit Product' : 'Add New Product'}
          </h1>
          <p className="text-xs text-vigo-gray-500">
            {isEdit
              ? 'Update specifications, prices and photos for this item.'
              : 'Add items manually or paste any Meesho link to auto-fill details in 1-click.'}
          </p>
        </div>
      </div>

      {/* Toast message */}
      {message && (
        <div
          className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-sm transition-all ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          AI AUTO-FILL FROM MEESHO BOX (Only on Add Product or optional)
          ───────────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-purple-200 bg-gradient-to-br from-purple-50 via-pink-50 to-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-purple-900 font-bold text-base mb-1">
          <Sparkles className="h-5 w-5 text-purple-600 animate-pulse" />
          <span>⚡ AI 1-Click Auto-Fill from Meesho Link</span>
          <span className="ml-auto rounded-full bg-purple-200/70 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
            AI Scraper
          </span>
        </div>
        <p className="text-xs text-vigo-gray-600 mb-3.5 max-w-2xl leading-relaxed">
          Paste any Meesho product URL below. AI will automatically extract the title, description, base cost, product code, and automatically download and permanently store all HD images in our Supabase Storage bucket!
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              type="url"
              value={scrapeUrl}
              onChange={(e) => setScrapeUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAiScrape();
                }
              }}
              placeholder="https://www.meesho.com/men-smart-watch/p/..."
              className="w-full rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm text-vigo-gray-900 placeholder:text-vigo-gray-400 outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-200 shadow-sm"
              disabled={scraping}
            />
          </div>
          <button
            type="button"
            onClick={handleAiScrape}
            disabled={scraping || !scrapeUrl.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-purple-700 hover:to-pink-700 transition-all disabled:opacity-50 shrink-0"
          >
            {scraping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Extracting...</span>
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 fill-current" />
                <span>Auto-Fill with AI</span>
              </>
            )}
          </button>
        </div>

        {scraping && scrapeStatus && (
          <div className="mt-2.5 flex items-center gap-2 text-xs font-medium text-purple-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{scrapeStatus}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic info */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-vigo-gray-900">Basic Information</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20"
                placeholder="e.g. Vintage Polarized Sunglasses for Men"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20 leading-relaxed"
                placeholder="Detailed specifications, fabric, features and packaging info..."
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20 bg-white"
              >
                <option value="">No Category (Uncategorized)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20 bg-white"
              >
                <option value="">Direct / Own Stock</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Pricing & Inventory */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-vigo-gray-900">Pricing & Inventory</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Selling Price (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm font-semibold text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20"
                placeholder="299"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Compare At / MRP (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20"
                placeholder="599"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                Stock Quantity
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20"
                placeholder="10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-vigo-gray-700">
                SKU / Code
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-vigo-blue focus:ring-2 focus:ring-vigo-blue/20 font-mono"
                placeholder="VG-101"
              />
            </div>
          </div>
        </div>

        {/* Meesho Dropshipping Integration Box */}
        <div className="rounded-2xl border border-pink-200 bg-pink-50/40 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-bold text-pink-900 flex items-center gap-2">
              <span>Meesho Dropshipping Integration</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-pink-100 text-pink-800">
                Dropship
              </span>
            </h2>
          </div>
          <p className="text-xs text-vigo-gray-600 mb-4">
            Link this product to your Meesho code to calculate your net profit margin and auto-fill courier packing slips.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-vigo-gray-700">
                Meesho Product Code / ID
              </label>
              <input
                type="text"
                value={meeshoProductId}
                onChange={(e) => setMeeshoProductId(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 bg-white px-3.5 py-2.5 text-sm font-mono text-vigo-gray-900 outline-none focus:border-pink-600"
                placeholder="e.g. s-12345678 or 1yqtzp"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-vigo-gray-700">
                Meesho Base Cost Price (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={meeshoBaseCost}
                onChange={(e) => setMeeshoBaseCost(e.target.value)}
                className="w-full rounded-xl border border-vigo-gray-300 bg-white px-3.5 py-2.5 text-sm text-vigo-gray-900 outline-none focus:border-pink-600"
                placeholder="e.g. 199"
              />
              {price && meeshoBaseCost && Number(price) >= Number(meeshoBaseCost) && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                  <span>💰 Expected Net Profit:</span>
                  <span className="font-bold underline">
                    +₹{Math.max(0, Number(price) - Number(meeshoBaseCost))} per order
                  </span>
                  <span className="text-emerald-600 font-normal">
                    ({Math.round(((Number(price) - Number(meeshoBaseCost)) / Number(price)) * 100)}% margin)
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            PERMANENT PRODUCT IMAGES & DEVICE STORAGE UPLOAD
            ───────────────────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-vigo-gray-900 flex items-center gap-2">
                <span>Product Images</span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
                  Supabase Storage
                </span>
              </h2>
              <p className="text-xs text-vigo-gray-500 mt-0.5">
                Upload photos directly from your phone/computer into our storage. The first image is the cover image.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualUrl(!showManualUrl)}
                className="text-xs font-medium text-vigo-blue hover:underline"
              >
                {showManualUrl ? 'Hide URL field' : '+ Add by URL'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFiles}
                className="inline-flex items-center gap-1.5 rounded-xl bg-vigo-blue px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-vigo-blue-dark transition-colors disabled:opacity-50"
              >
                {uploadingFiles ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                <span>{uploadingFiles ? 'Uploading...' : 'Upload Photos'}</span>
              </button>
            </div>
          </div>

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                uploadFilesToStorage(e.target.files);
              }
            }}
          />

          {/* Optional manual URL input */}
          {showManualUrl && (
            <div className="mb-4 flex gap-2 rounded-xl border border-vigo-gray-200 bg-vigo-gray-50 p-3">
              <input
                type="url"
                value={manualUrlInput}
                onChange={(e) => setManualUrlInput(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="flex-1 rounded-lg border border-vigo-gray-300 bg-white px-3 py-1.5 text-xs text-vigo-gray-900 outline-none focus:border-vigo-blue"
              />
              <button
                type="button"
                onClick={handleAddManualUrl}
                disabled={!manualUrlInput.trim() || uploadingFiles}
                className="rounded-lg bg-vigo-gray-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-50"
              >
                Save & Add
              </button>
            </div>
          )}

          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              isDragging
                ? 'border-vigo-blue bg-blue-50/50 scale-[1.01]'
                : 'border-vigo-gray-300 hover:border-vigo-blue/60 hover:bg-vigo-gray-50/50'
            }`}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-vigo-blue group-hover:bg-blue-100 transition-colors">
              {uploadingFiles ? (
                <Loader2 className="h-6 w-6 animate-spin text-vigo-blue" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <div className="mt-3">
              <p className="text-sm font-semibold text-vigo-gray-800">
                {uploadingFiles ? 'Uploading images to storage...' : 'Click to browse files or drag & drop images here'}
              </p>
              <p className="text-xs text-vigo-gray-500 mt-1">
                Supports multiple files: JPG, PNG, WEBP (stored permanently in Supabase)
              </p>
            </div>
          </div>

          {/* Uploaded Images Gallery Cards */}
          {images.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-vigo-gray-500">
                  Attached Photos ({images.length})
                </span>
                <span className="text-xs text-vigo-gray-400">
                  Drag or click ⭐ to set as cover image
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {images.map((imgUrl, idx) => {
                  const isCover = idx === 0;
                  const isSupabaseHosted = imgUrl.includes('supabase.co');

                  return (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className={`group relative overflow-hidden rounded-xl border bg-white shadow-xs transition-all ${
                        isCover
                          ? 'border-2 border-vigo-blue ring-2 ring-vigo-blue/20'
                          : 'border-vigo-gray-200 hover:border-vigo-gray-400'
                      }`}
                    >
                      {/* Image Thumbnail */}
                      <div className="relative aspect-square w-full bg-vigo-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={`Product photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://placehold.co/400x400?text=Invalid+Image';
                          }}
                        />

                        {/* Badges */}
                        <div className="absolute left-2 top-2 flex flex-col gap-1">
                          {isCover && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-vigo-blue px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                              <Star className="h-2.5 w-2.5 fill-current" /> Cover
                            </span>
                          )}
                          {isSupabaseHosted && (
                            <span className="inline-flex items-center rounded-md bg-emerald-600/90 backdrop-blur-xs px-1.5 py-0.5 text-[9px] font-medium text-white shadow-xs">
                              ☁️ Supabase
                            </span>
                          )}
                        </div>

                        {/* Hover Overlay Controls */}
                        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/45 opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                          {!isCover && (
                            <button
                              type="button"
                              onClick={() => setAsCover(idx)}
                              title="Set as Cover Image"
                              className="rounded-lg bg-white p-1.5 text-vigo-gray-800 hover:bg-vigo-blue hover:text-white transition-colors"
                            >
                              <Star className="h-4 w-4" />
                            </button>
                          )}
                          <a
                            href={imgUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open full size"
                            className="rounded-lg bg-white p-1.5 text-vigo-gray-800 hover:bg-vigo-gray-100 transition-colors"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            title="Delete image"
                            className="rounded-lg bg-white p-1.5 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="p-2 text-center text-[10px] text-vigo-gray-500 truncate font-mono">
                        #{idx + 1} • {imgUrl.split('/').pop()?.slice(0, 15) || 'image'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Status */}
        <div className="rounded-2xl border border-vigo-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-vigo-gray-900">Visibility & Status</h2>
          <label className="inline-flex cursor-pointer items-center gap-3">
            <div
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isActive ? 'bg-vigo-blue' : 'bg-vigo-gray-300'
              }`}
              onClick={() => setIsActive(!isActive)}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  isActive ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </div>
            <div>
              <span className="text-sm font-semibold text-vigo-gray-800 block">
                {isActive ? 'Active — Live in Catalogue' : 'Draft — Hidden from Store'}
              </span>
              <span className="text-xs text-vigo-gray-500">
                {isActive
                  ? 'This product will be instantly visible to shoppers and WhatsApp AI.'
                  : 'Product will only be saved as a draft in the admin dashboard.'}
              </span>
            </div>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || uploadingFiles || scraping}
            className="inline-flex items-center gap-2 rounded-xl bg-vigo-blue px-7 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-vigo-blue-dark disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{isEdit ? 'Save Changes' : 'Publish Product'}</span>
          </button>
          <Link
            href="/admin/products"
            className="rounded-xl border border-vigo-gray-300 bg-white px-6 py-3 text-sm font-medium text-vigo-gray-700 shadow-xs transition-colors hover:bg-vigo-gray-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
