/* ===================================================================
   Input Validators — Zod schemas for all API inputs
   =================================================================== */

import { z } from 'zod';

// ─── Products ─────────────────────────────────────────────────────

export const productCreateSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(200),
  description: z.string().max(5000).nullable().optional(),
  price: z.number().positive('Price must be positive'),
  compare_at_price: z.number().positive().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  images: z.array(z.string().url()).max(10).default([]),
  stock_qty: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
  sku: z.string().max(50).nullable().optional(),
  supplier_id: z.string().uuid().nullable().optional(),
  meesho_product_id: z.string().max(100).nullable().optional(),
  meesho_base_cost: z.number().min(0).nullable().optional(),
});

export const productUpdateSchema = productCreateSchema.partial();

// ─── Categories ───────────────────────────────────────────────────

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

// ─── Orders ───────────────────────────────────────────────────────

export const orderCreateSchema = z.object({
  customer_id: z.string().uuid(),
  items: z.array(
    z.object({
      product_id: z.string().uuid(),
      qty: z.number().int().positive(),
    })
  ).min(1, 'At least one item is required'),
  payment_method: z.enum(['upi', 'cod']),
  notes: z.string().max(1000).nullable().optional(),
  shipping_fee: z.number().min(0).optional(),
  delivery_address: z.string().optional(),
  delivery_city: z.string().optional(),
  delivery_state: z.string().optional(),
  delivery_pincode: z.string().optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum([
    'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned',
  ]),
});

// ─── Customers ────────────────────────────────────────────────────

export const customerCreateSchema = z.object({
  name: z.string().min(1).max(200),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian phone number required'),
  email: z.string().email().nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  pincode: z.string().regex(/^\d{6}$/, 'Valid 6-digit pincode required').nullable().optional(),
  whatsapp_chat_id: z.string().nullable().optional(),
});

export const customerUpdateSchema = customerCreateSchema.partial();

// ─── Suppliers ────────────────────────────────────────────────────

export const supplierCreateSchema = z.object({
  name: z.string().min(1).max(200),
  contact: z.string().max(200).nullable().optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const supplierUpdateSchema = supplierCreateSchema.partial();

// ─── Shipments ────────────────────────────────────────────────────

export const shipmentCreateSchema = z.object({
  order_id: z.string().uuid(),
  carrier: z.string().max(100).nullable().optional(),
  tracking_number: z.string().max(100).nullable().optional(),
  status: z.enum([
    'pending', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'returned',
  ]).default('pending'),
});

export const shipmentUpdateSchema = shipmentCreateSchema.partial().omit({ order_id: true });

// ─── Store Settings ───────────────────────────────────────────────

export const storeSettingSchema = z.object({
  key: z.string().min(1).max(100),
  value: z.string().max(5000),
});

// ─── UPI Submission & Verification ──────────────────────────────

export const upiSubmitSchema = z.object({
  order_id: z.string().uuid(),
  utr_number: z.string().regex(/^\d{12}$/, 'Valid 12-digit UTR reference number required'),
  upi_id: z.string().max(100).optional(),
});

export const upiVerifySchema = z.object({
  payment_id: z.string().uuid(),
  status: z.enum(['paid', 'failed']),
});

// ─── Helper ───────────────────────────────────────────────────────

export function validateBody<T>(schema: z.ZodSchema<T>, data: unknown): {
  success: true; data: T;
} | {
  success: false; error: string;
} {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const messages = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  return { success: false, error: messages.join('; ') };
}
