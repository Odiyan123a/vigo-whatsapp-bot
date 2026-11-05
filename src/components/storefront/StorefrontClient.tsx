'use client';

/* ===================================================================
   Storefront Client Wrapper — Handles search & category filtering state
   =================================================================== */

import { useState } from 'react';
import type { Category, Product } from '@/types';
import SearchBar from './SearchBar';
import CategoryFilter from './CategoryFilter';
import ProductGrid from './ProductGrid';

interface StorefrontClientProps {
  initialProducts: Product[];
  categories: Category[];
}

export default function StorefrontClient({
  initialProducts,
  categories,
}: StorefrontClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <SearchBar value={searchQuery} onChange={setSearchQuery} />
        {categories.length > 0 && (
          <CategoryFilter
            categories={categories}
            selected={selectedCategory}
            onSelect={setSelectedCategory}
          />
        )}
      </div>

      <ProductGrid
        products={initialProducts}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
      />
    </div>
  );
}
