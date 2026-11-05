'use client';

/* ===================================================================
   Category Filter — Clean Minimalist Horizontal Scrollable Pills
   =================================================================== */

import type { Category } from '@/types';

interface CategoryFilterProps {
  categories: Category[];
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
}

export default function CategoryFilter({
  categories,
  selected,
  onSelect,
}: CategoryFilterProps) {
  return (
    <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1">
      {/* All pill */}
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`shrink-0 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-wider transition-all duration-200 ${
          selected === null
            ? 'bg-gray-900 text-white shadow-sm'
            : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-400 hover:text-gray-900'
        }`}
      >
        All Collections
      </button>

      {/* Category pills */}
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onSelect(cat.id)}
          className={`shrink-0 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-wider transition-all duration-200 ${
            selected === cat.id
              ? 'bg-gray-900 text-white shadow-sm'
              : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-400 hover:text-gray-900'
          }`}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}
