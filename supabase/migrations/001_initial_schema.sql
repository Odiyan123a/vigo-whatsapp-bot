-- ===================================================================
-- VIGO STORE — Supabase PostgreSQL Schema
-- Migration: 001_initial_schema
-- ===================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── CATEGORIES ──────────────────────────────────────────────────

CREATE TABLE categories (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url   TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── SUPPLIERS ───────────────────────────────────────────────────

CREATE TABLE suppliers (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL,
  contact    TEXT,
  email      TEXT,
  phone      TEXT,
  notes      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── PRODUCTS ────────────────────────────────────────────────────

CREATE TABLE products (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id      UUID REFERENCES categories(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  description      TEXT,
  price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  compare_at_price NUMERIC(10,2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  images           TEXT[] NOT NULL DEFAULT '{}',
  stock_qty        INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  is_active        BOOLEAN NOT NULL DEFAULT true,
  sku              TEXT,
  supplier_id      UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  meesho_product_id TEXT,
  meesho_base_cost  NUMERIC(10,2),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category  ON products(category_id);
CREATE INDEX idx_products_slug      ON products(slug);
CREATE INDEX idx_products_is_active ON products(is_active);

-- ─── CUSTOMERS ───────────────────────────────────────────────────

CREATE TABLE customers (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  phone           TEXT NOT NULL,
  email           TEXT,
  address         TEXT,
  city            TEXT,
  state           TEXT,
  pincode         TEXT,
  whatsapp_chat_id TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_customers_phone ON customers(phone);

-- ─── ORDERS ──────────────────────────────────────────────────────

CREATE TYPE order_status AS ENUM (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'
);

CREATE TYPE payment_method AS ENUM ('upi', 'cod');

CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');

CREATE TABLE orders (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id       UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status            order_status NOT NULL DEFAULT 'pending',
  subtotal          NUMERIC(10,2) NOT NULL DEFAULT 0,
  shipping_fee      NUMERIC(10,2) NOT NULL DEFAULT 0,
  total             NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method    payment_method NOT NULL DEFAULT 'cod',
  payment_status    payment_status NOT NULL DEFAULT 'pending',
  meesho_order_id   TEXT,
  meesho_status     TEXT,
  margin_profit     NUMERIC(10,2),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_status   ON orders(status);
CREATE INDEX idx_orders_created  ON orders(created_at DESC);

-- ─── ORDER ITEMS ─────────────────────────────────────────────────

CREATE TABLE order_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  qty         INTEGER NOT NULL CHECK (qty > 0),
  unit_price  NUMERIC(10,2) NOT NULL,
  total_price NUMERIC(10,2) NOT NULL
);

CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ─── PAYMENTS ────────────────────────────────────────────────────

CREATE TABLE payments (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id             UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_method       payment_method NOT NULL DEFAULT 'upi',
  utr_number           TEXT,             -- 12-digit Indian banking reference
  upi_id               TEXT,             -- Merchant or Customer UPI ID
  amount               NUMERIC(10,2) NOT NULL,
  status               payment_status NOT NULL DEFAULT 'pending',
  verified_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE UNIQUE INDEX idx_payments_utr ON payments(utr_number) WHERE utr_number IS NOT NULL;

-- ─── STORE SETTINGS ─────────────────────────────────────────────

CREATE TABLE store_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Default settings
INSERT INTO store_settings (key, value) VALUES
  ('store_name', 'VIGO STORE'),
  ('shipping_fee', '79'),
  ('free_shipping_threshold', '999'),
  ('whatsapp_number', '***REMOVED_PHONE_NUMBER***'),
  ('currency', 'INR'),
  ('cod_enabled', 'true'),
  ('upi_enabled', 'true'),
  ('upi_id', 'vigostore@upi'),
  ('upi_name', 'VIGO STORE');

-- ─── SHIPMENTS ──────────────────────────────────────────────────

CREATE TYPE shipment_status AS ENUM (
  'pending', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'returned'
);

CREATE TABLE shipments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  carrier         TEXT,
  tracking_number TEXT,
  status          shipment_status NOT NULL DEFAULT 'pending',
  shipped_at      TIMESTAMPTZ,
  delivered_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_shipments_order ON shipments(order_id);

-- ─── AUDIT LOGS ─────────────────────────────────────────────────

CREATE TABLE audit_logs (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name   TEXT NOT NULL,
  record_id    TEXT NOT NULL,
  action       TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data     JSONB,
  new_data     JSONB,
  performed_by UUID,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_table   ON audit_logs(table_name);
CREATE INDEX idx_audit_logs_record  ON audit_logs(record_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

-- ─── AUDIT TRIGGER FUNCTION ─────────────────────────────────────

CREATE OR REPLACE FUNCTION audit_trigger_fn()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_logs (table_name, record_id, action, new_data, performed_by)
    VALUES (TG_TABLE_NAME, NEW.id::TEXT, 'INSERT', to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO audit_logs (table_name, record_id, action, old_data, new_data, performed_by)
    VALUES (TG_TABLE_NAME, NEW.id::TEXT, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO audit_logs (table_name, record_id, action, old_data, performed_by)
    VALUES (TG_TABLE_NAME, OLD.id::TEXT, 'DELETE', to_jsonb(OLD), auth.uid());
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach audit triggers to critical tables
CREATE TRIGGER audit_orders   AFTER INSERT OR UPDATE OR DELETE ON orders   FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();
CREATE TRIGGER audit_payments AFTER INSERT OR UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();
CREATE TRIGGER audit_products AFTER INSERT OR UPDATE OR DELETE ON products FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

-- ─── UPDATED_AT TRIGGER ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_products_updated   BEFORE UPDATE ON products   FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_customers_updated  BEFORE UPDATE ON customers  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_orders_updated     BEFORE UPDATE ON orders     FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_suppliers_updated  BEFORE UPDATE ON suppliers  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_shipments_updated  BEFORE UPDATE ON shipments  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── ROW LEVEL SECURITY ─────────────────────────────────────────

ALTER TABLE categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE products      ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers     ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders        ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items   ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers     ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs    ENABLE ROW LEVEL SECURITY;

-- Public read for storefront (categories & active products)
CREATE POLICY "Public can view active categories"
  ON categories FOR SELECT USING (is_active = true);

CREATE POLICY "Public can view active products"
  ON products FOR SELECT USING (is_active = true);

-- Public can read store settings
CREATE POLICY "Public can read store settings"
  ON store_settings FOR SELECT USING (true);

-- Authenticated admin users get full access
-- (In production, add role checks via auth.jwt() ->> 'role')
CREATE POLICY "Admins full access categories"
  ON categories FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access products"
  ON products FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access customers"
  ON customers FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access orders"
  ON orders FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access order_items"
  ON order_items FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can view payments"
  ON payments FOR SELECT USING (auth.role() = 'authenticated');

-- Prevent dashboard users from directly updating verified payments
CREATE POLICY "Only service role can modify payments"
  ON payments FOR UPDATE USING (false);

CREATE POLICY "Only service role can insert payments"
  ON payments FOR INSERT WITH CHECK (false);

CREATE POLICY "Admins full access store_settings"
  ON store_settings FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access suppliers"
  ON suppliers FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins full access shipments"
  ON shipments FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can view audit_logs"
  ON audit_logs FOR SELECT USING (auth.role() = 'authenticated');

-- ─── SEED DATA (demo categories & store settings) ────────────────

INSERT INTO categories (name, slug, description, sort_order) VALUES
  ('Electronics',  'electronics',  'Gadgets, accessories & electronics', 1),
  ('Fashion',      'fashion',      'Clothing, shoes & accessories', 2),
  ('Home & Living','home-living',  'Home decor & daily essentials', 3),
  ('Beauty',       'beauty',       'Skincare, makeup & personal care', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO store_settings (key, value, description) VALUES
  ('shipping_fee', '49', 'Standard delivery fee in INR'),
  ('free_shipping_threshold', '999', 'Free shipping for orders above this INR amount'),
  ('store_name', 'VIGO STORE', 'Store brand name'),
  ('support_phone', '***REMOVED_PHONE_NUMBER***', 'WhatsApp support number'),
  ('merchant_upi_id', 'vigostore@upi', 'Default UPI ID for customer QR / payments')
ON CONFLICT (key) DO NOTHING;
