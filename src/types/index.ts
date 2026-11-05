/* ===================================================================
   VIGO STORE — Shared TypeScript Types
   =================================================================== */

// ─── Database Row Types ───────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  images: string[];
  stock_qty: number;
  is_active: boolean;
  sku: string | null;
  supplier_id: string | null;
  meesho_product_id?: string | null;
  meesho_url?: string | null;
  meesho_base_cost?: number | null;
  created_at: string;
  updated_at: string;
  // joined
  category?: Category;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  whatsapp_chat_id: string | null;
  created_at: string;
  updated_at: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type PaymentMethod = 'upi' | 'cod';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface Order {
  id: string;
  customer_id: string;
  status: OrderStatus;
  subtotal: number;
  shipping_fee: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  delivery_address?: string | null;
  delivery_city?: string | null;
  delivery_state?: string | null;
  delivery_pincode?: string | null;
  meesho_order_id?: string | null;
  meesho_status?: 'pending_dispatch' | 'placed' | 'shipped' | 'delivered' | 'rto_returned' | null;
  margin_profit?: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // joined
  customer?: Customer;
  order_items?: OrderItem[];
  payments?: Payment[];
  shipment?: Shipment;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  qty: number;
  unit_price: number;
  total_price: number;
  // joined
  product?: Product;
}

export interface Payment {
  id: string;
  order_id: string;
  payment_method: PaymentMethod;
  utr_number: string | null;
  upi_id: string | null;
  amount: number;
  status: PaymentStatus;
  verified_at: string | null;
  created_at: string;
}

export interface StoreSetting {
  key: string;
  value: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ShipmentStatus =
  | 'pending'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'returned';

export interface Shipment {
  id: string;
  order_id: string;
  carrier: string | null;
  tracking_number: string | null;
  status: ShipmentStatus;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  performed_by: string | null;
  created_at: string;
}

// ─── API Request / Response Types ────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  per_page: number;
}

// ─── WhatsApp Types ──────────────────────────────────────────────

export interface WhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: 'text' | 'interactive' | 'image' | 'document';
  text?: { body: string };
}

export interface WhatsAppWebhookBody {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: Array<{ profile: { name: string }; wa_id: string }>;
        messages?: WhatsAppMessage[];
      };
      field: string;
    }>;
  }>;
}

// ─── AI Types ────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'function';
  content: string;
  name?: string;
}

export interface AIToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

// ─── Dashboard Stats ─────────────────────────────────────────────

export interface DashboardStats {
  total_orders: number;
  total_revenue: number;
  pending_orders: number;
  total_customers: number;
  total_products: number;
  recent_orders: Order[];
  revenue_today: number;
  orders_today: number;
}
