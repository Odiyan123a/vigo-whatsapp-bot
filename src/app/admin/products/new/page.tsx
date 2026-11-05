'use client';

/* ===================================================================
   Admin — Add New Product Page
   =================================================================== */

import ProductForm from '@/components/admin/ProductForm';

export default function NewProductPage() {
  return (
    <div className="max-w-4xl mx-auto py-2">
      <ProductForm />
    </div>
  );
}
