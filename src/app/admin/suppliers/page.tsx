'use client';

/* ===================================================================
   Admin — Suppliers Management Page
   =================================================================== */

import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Truck, Loader2, X, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Supplier } from '@/types';

export default function AdminSuppliersPage() {
  const supabase = createClient();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/suppliers');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load suppliers');
      setSuppliers(json.data || []);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setContact('');
    setEmail('');
    setPhone('');
    setNotes('');
    setIsOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setContact(s.contact || '');
    setEmail(s.email || '');
    setPhone(s.phone || '');
    setNotes(s.notes || '');
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setSaving(true);
      const payload = {
        name: name.trim(),
        contact: contact.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        notes: notes.trim() || null,
      };

      const url = editingId ? `/api/admin/suppliers?id=${editingId}` : '/api/admin/suppliers';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save supplier');

      setIsOpen(false);
      fetchSuppliers();
    } catch (err: unknown) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, sName: string) => {
    if (!confirm(`Are you sure you want to delete supplier "${sName}"?`)) return;

    try {
      const res = await fetch(`/api/admin/suppliers?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete');
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-vigo-gray-900">Suppliers</h1>
          <p className="text-sm text-vigo-gray-500">
            Keep track of dropshipping and wholesale vendor contacts.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-vigo-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-vigo-blue-dark transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-vigo-gray-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-vigo-blue" />
          </div>
        ) : suppliers.length === 0 ? (
          <div className="py-16 text-center text-vigo-gray-500">
            <Truck className="mx-auto h-12 w-12 text-vigo-gray-300 mb-2" />
            <p className="font-medium">No suppliers added yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-vigo-gray-600">
              <thead className="border-b border-vigo-gray-200 bg-vigo-gray-50 text-xs uppercase font-semibold text-vigo-gray-700">
                <tr>
                  <th className="px-6 py-4">Company Name</th>
                  <th className="px-6 py-4">Contact Person</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Notes</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vigo-gray-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-vigo-gray-50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-vigo-gray-900">{s.name}</td>
                    <td className="px-6 py-4 text-vigo-gray-700">{s.contact || '—'}</td>
                    <td className="px-6 py-4 font-mono text-xs text-vigo-gray-700">{s.phone || '—'}</td>
                    <td className="px-6 py-4 text-xs text-vigo-gray-500">{s.email || '—'}</td>
                    <td className="px-6 py-4 text-xs text-vigo-gray-500 max-w-xs truncate">
                      {s.notes || '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(s)}
                          className="rounded-lg p-1.5 text-vigo-gray-500 hover:bg-vigo-gray-100 hover:text-vigo-gray-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(s.id, s.name)}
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

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-vigo-gray-100 pb-4">
              <h3 className="text-lg font-bold text-vigo-gray-900">
                {editingId ? 'Edit Supplier' : 'Add Supplier'}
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
                  Supplier / Vendor Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Shenzhen Electronics Co."
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91..."
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vendor@mail.com"
                    className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-vigo-gray-600 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment terms, delivery turnaround, lead times..."
                  className="w-full rounded-xl border border-vigo-gray-200 px-3.5 py-2.5 text-sm text-vigo-gray-900 focus:border-vigo-blue focus:outline-none"
                />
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
