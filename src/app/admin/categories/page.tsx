'use client';

/* ===================================================================
   Admin — Categories Management Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Loader2, Grid3X3, Check, X, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { slugify } from '@/lib/utils';
import type { Category } from '@/types';

export default function AdminCategoriesPage() {
  const supabase = createClient();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form modal/panel
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/categories');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load categories');
      setCategories(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setSortOrder((categories.length + 1).toString());
    setIsActive(true);
    setIsOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || '');
    setImageUrl(cat.image_url || '');
    setSortOrder(cat.sort_order.toString());
    setIsActive(cat.is_active);
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setSaving(true);
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        sort_order: parseInt(sortOrder, 10) || 0,
        is_active: isActive,
      };

      const url = editingId ? `/api/categories?id=${editingId}` : '/api/categories';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save category');

      setIsOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, catName: string) => {
    if (!confirm(`Are you sure you want to delete category "${catName}"?`)) return;

    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete');
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Categories</h1>
          <p className="text-sm text-vigo-gray-500">
            Organize products into customer-facing departments.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-vigo-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-vigo-blue-dark transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Categories Table */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
          </div>
        ) : categories.length === 0 ? (
          <div className="py-16 text-center text-vigo-gray-500">
            <Grid3X3 className="mx-auto h-12 w-12 text-vigo-gray-300 mb-2" />
            <p className="font-medium">No categories added yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-vigo-gray-600">
              <thead className="border-b border-vigo-gray-200 bg-vigo-gray-50 text-xs uppercase font-semibold text-vigo-gray-700">
                <tr>
                  <th className="px-6 py-4">Sort</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Slug</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vigo-gray-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-vigo-gray-50 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-vigo-gray-400">
                      {cat.sort_order}
                    </td>
                    <td className="px-6 py-4 font-semibold text-vigo-gray-900">{cat.name}</td>
                    <td className="px-6 py-4 font-mono text-xs text-vigo-gray-500">{cat.slug}</td>
                    <td className="px-6 py-4 text-xs text-vigo-gray-500 max-w-xs truncate">
                      {cat.description || '—'}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          cat.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {cat.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(cat)}
                          className="rounded-lg p-1.5 text-vigo-gray-500 hover:bg-vigo-gray-100 hover:text-vigo-gray-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(cat.id, cat.name)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal / Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-vigo-gray-100 pb-4">
              <h3 className="text-lg font-bold text-vigo-gray-900">
                {editingId ? 'Edit Category' : 'Create Category'}
              </h3>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 text-vigo-gray-400 hover:text-vigo-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Trendy Gadgets"
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief note about what this category includes..."
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none focus:ring-1 focus:ring-vigo-blue"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 cursor-pointer pb-2.5">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 rounded border-vigo-gray-300 text-vigo-blue focus:ring-vigo-blue"
                    />
                    <span className="text-sm font-medium text-vigo-gray-700">Active</span>
                  </label>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-vigo-gray-100">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-vigo-gray-600 hover:bg-vigo-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-vigo-blue px-5 py-2 text-sm font-semibold text-white hover:bg-vigo-blue-dark disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingId ? 'Update' : 'Create'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
