'use client';

/* ===================================================================
   Product Grid — Clean E-Commerce Grid with Filters
   =================================================================== */

import { useMemo } from 'react';
import { PackageSearch } from 'lucide-react';
import type { Product } from '@/types';
import ProductCard from '@/components/storefront/ProductCard';

interface ProductGridProps {
  products: Product[];
  searchQuery: string;
  selectedCategory: string | null;
}

export default function ProductGrid({
  products,
  searchQuery,
  selectedCategory,
}: ProductGridProps) {
  const filtered = useMemo(() => {
    let result = products;

    // Filter by category
    if (selectedCategory) {
      result = result.filter((p) => p.category_id === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.category?.name && p.category.name.toLowerCase().includes(q))
      );
    }

    return result;
  }, [products, searchQuery, selectedCategory]);

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-gray-200 bg-white py-20 px-4 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-50 text-gray-400">
          <PackageSearch className="h-8 w-8" />
        </div>
        <h3 className="mb-1 text-base font-bold text-gray-900">
          No matching products found
        </h3>
        <p className="max-w-sm text-xs sm:text-sm text-gray-500">
          {searchQuery
            ? `We couldn't find anything matching "${searchQuery}". Try another keyword or browse our full collection.`
            : 'New drops are arriving shortly. Stay tuned!'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {filtered.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
