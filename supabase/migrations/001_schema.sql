-- ============================================================================
-- Om Sai Fancy Dress - Migration 001: Core Schema, Enums, Constraints & Indexes
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- Custom Enums
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('owner', 'staff');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.costume_category AS ENUM (
    'mythological',
    'freedom_fighters',
    'animals',
    'professions',
    'folk_dance',
    'historical',
    'superheroes',
    'seasonal_festive',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.costume_size AS ENUM (
    'kids_2_4',
    'kids_5_7',
    'kids_8_10',
    'kids_11_13',
    'XS',
    'S',
    'M',
    'L',
    'XL',
    'XXL',
    'free_size'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.customer_type AS ENUM ('school', 'individual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'booked',
    'packed',
    'delivered',
    'returned',
    'cleaned',
    'closed',
    'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.fulfillment_method AS ENUM ('pickup', 'delivery');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_type AS ENUM (
    'advance',
    'deposit',
    'balance',
    'late_fee',
    'damage_charge',
    'deposit_refund'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_method AS ENUM ('cash', 'upi', 'card', 'bank_transfer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.device_kind AS ENUM ('mobile', 'tablet', 'desktop', 'unknown');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.stock_movement_type AS ENUM (
    'initial',
    'restock',
    'sent_to_cleaning',
    'cleaned',
    'marked_damaged',
    'repaired',
    'marked_lost',
    'found',
    'audit_adjustment'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- Utility Trigger Function: updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users; no public sign-up)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  phone text,
  role public.app_role NOT NULL DEFAULT 'staff',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_role_active ON public.profiles (role, is_active);

-- ----------------------------------------------------------------------------
-- 2. Shop Settings (Singleton row id = 1)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name text NOT NULL DEFAULT 'Om Sai Fancy Dress',
  tagline text NOT NULL DEFAULT 'Stage-Ready Costumes for Schools & Celebrations',
  public_phone text NOT NULL DEFAULT '+91 98200 45108',
  whatsapp_number text NOT NULL DEFAULT '919820045108',
  invoice_address text NOT NULL DEFAULT 'Shop 14, Natraj Theatre Lane, Near Gandhi Chowk, Pune 411004',
  invoice_footer_terms text NOT NULL DEFAULT 'Please return costumes with all accessories on or before the return date. Security deposit is refunded upon inspection after deducting any late fee or damage charges.',
  default_daily_late_fee numeric(10, 2) NOT NULL DEFAULT 50.00 CHECK (default_daily_late_fee >= 0),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_shop_settings_updated_at
  BEFORE UPDATE ON public.shop_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.shop_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Costumes (Stock Catalog)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.costumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  category public.costume_category NOT NULL,
  size public.costume_size NOT NULL,
  description text,
  photo_url text,
  photo_path text,
  total_quantity integer NOT NULL CHECK (total_quantity >= 0),
  cleaning_quantity integer NOT NULL DEFAULT 0 CHECK (cleaning_quantity >= 0),
  damaged_quantity integer NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
  lost_quantity integer NOT NULL DEFAULT 0 CHECK (lost_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 2 CHECK (low_stock_threshold >= 0),
  rent_amount numeric(10, 2) NOT NULL CHECK (rent_amount >= 0),
  deposit_amount numeric(10, 2) NOT NULL CHECK (deposit_amount >= 0),
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_costumes_status_bounds CHECK (
    cleaning_quantity + damaged_quantity + lost_quantity <= total_quantity
  )
);

CREATE TRIGGER trg_costumes_updated_at
  BEFORE UPDATE ON public.costumes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_costumes_category_size ON public.costumes (category, size);
CREATE INDEX IF NOT EXISTS idx_costumes_active_featured ON public.costumes (is_active, is_featured);
CREATE INDEX IF NOT EXISTS idx_costumes_name ON public.costumes (lower(name));

-- ----------------------------------------------------------------------------
-- 4. Orders
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1001;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  seq_val bigint;
BEGIN
  seq_val := nextval('public.order_number_seq');
  RETURN 'OSFD-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(seq_val::text, 4, '0');
END;
$$;

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT public.generate_order_number(),
  customer_type public.customer_type NOT NULL,
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  organization_name text,
  customer_phone text NOT NULL CHECK (char_length(trim(customer_phone)) >= 7),
  customer_address text,
  student_names text,
  internal_notes text,
  event_name text,
  event_date date NOT NULL,
  pickup_date date NOT NULL,
  return_date date NOT NULL,
  fulfillment_method public.fulfillment_method NOT NULL DEFAULT 'pickup',
  status public.order_status NOT NULL DEFAULT 'booked',
  subtotal_rent numeric(10, 2) NOT NULL DEFAULT 0 CHECK (subtotal_rent >= 0),
  discount_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_rent numeric(10, 2) NOT NULL DEFAULT 0 CHECK (total_rent >= 0),
  deposit_required numeric(10, 2) NOT NULL DEFAULT 0 CHECK (deposit_required >= 0),
  advance_paid numeric(10, 2) NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
  deposit_paid numeric(10, 2) NOT NULL DEFAULT 0 CHECK (deposit_paid >= 0),
  additional_rent_paid numeric(10, 2) NOT NULL DEFAULT 0 CHECK (additional_rent_paid >= 0),
  late_fee numeric(10, 2) NOT NULL DEFAULT 0 CHECK (late_fee >= 0),
  damage_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (damage_charge >= 0),
  deposit_refunded numeric(10, 2) NOT NULL DEFAULT 0 CHECK (deposit_refunded >= 0),
  packed_at timestamptz,
  delivered_at timestamptz,
  returned_at timestamptz,
  cleaned_at timestamptz,
  closed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_orders_dates CHECK (return_date >= pickup_date)
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_orders_status_pickup ON public.orders (status, pickup_date);
CREATE INDEX IF NOT EXISTS idx_orders_status_return ON public.orders (status, return_date);
CREATE INDEX IF NOT EXISTS idx_orders_customer_type ON public.orders (customer_type);
CREATE INDEX IF NOT EXISTS idx_orders_daterange ON public.orders USING GIST (daterange(pickup_date, return_date, '[]'));

-- ----------------------------------------------------------------------------
-- 5. Order Items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  costume_id uuid NOT NULL REFERENCES public.costumes(id) ON DELETE RESTRICT,
  costume_name_snapshot text NOT NULL,
  category_snapshot public.costume_category NOT NULL,
  size_snapshot public.costume_size NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_rent numeric(10, 2) NOT NULL CHECK (unit_rent >= 0),
  unit_deposit numeric(10, 2) NOT NULL CHECK (unit_deposit >= 0),
  line_rent_total numeric(10, 2) GENERATED ALWAYS AS (quantity * unit_rent) STORED,
  line_deposit_total numeric(10, 2) GENERATED ALWAYS AS (quantity * unit_deposit) STORED,
  returned_quantity integer NOT NULL DEFAULT 0 CHECK (returned_quantity >= 0),
  damaged_quantity integer NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
  lost_quantity integer NOT NULL DEFAULT 0 CHECK (lost_quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_order_items_return_bounds CHECK (
    damaged_quantity + lost_quantity <= quantity AND returned_quantity <= quantity
  )
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_costume_id ON public.order_items (costume_id);

-- ----------------------------------------------------------------------------
-- 6. Stock Movements (Inventory Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  costume_id uuid NOT NULL REFERENCES public.costumes(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  movement_type public.stock_movement_type NOT NULL,
  quantity_delta integer NOT NULL,
  note text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_costume_time ON public.stock_movements (costume_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Order Status History
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  note text,
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history (order_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 8. Order Payments Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_type public.payment_type NOT NULL,
  amount numeric(10, 2) NOT NULL CHECK (amount > 0),
  method public.payment_method NOT NULL DEFAULT 'cash',
  reference_note text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_payments_order ON public.order_payments (order_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 9. Tracking Links (256-bit Random Tokens; Never Sequential IDs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tracking_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  token_hash text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  total_views integer NOT NULL DEFAULT 0 CHECK (total_views >= 0),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tracking_links_one_active_per_order
  ON public.tracking_links (order_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_tracking_links_order_created
  ON public.tracking_links (order_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. Tracking Visits
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tracking_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_link_id uuid NOT NULL REFERENCES public.tracking_links(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  visited_at timestamptz NOT NULL DEFAULT now(),
  device_type public.device_kind NOT NULL DEFAULT 'unknown',
  browser_family text,
  ip_hash text,
  is_first_open boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_tracking_visits_order_time
  ON public.tracking_visits (order_id, visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_tracking_visits_link_time
  ON public.tracking_visits (tracking_link_id, visited_at DESC);

-- ----------------------------------------------------------------------------
-- 11. Dashboard Notifications (Realtime Enabled in Migration 003)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dashboard_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('tracking_first_open', 'low_stock', 'overdue_order')),
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dashboard_notifications_unread_time
  ON public.dashboard_notifications (is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 12. Rate Limit Buckets (Serverless-Safe Postgres Rate Limiter)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key text PRIMARY KEY,
  request_count integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Financial Calculation Helper (Single Source of Truth)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_order_balance(p_order public.orders)
RETURNS TABLE (
  total_collected numeric(10, 2),
  net_charges numeric(10, 2),
  balance_due numeric(10, 2),
  refundable_deposit numeric(10, 2)
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_collected numeric(10, 2);
  v_charges numeric(10, 2);
  v_net numeric(10, 2);
BEGIN
  v_collected := COALESCE(p_order.advance_paid, 0)
               + COALESCE(p_order.deposit_paid, 0)
               + COALESCE(p_order.additional_rent_paid, 0);

  IF p_order.status = 'cancelled' THEN
    v_charges := 0;
    RETURN QUERY SELECT
      v_collected,
      0::numeric(10, 2),
      0::numeric(10, 2),
      GREATEST(0::numeric(10, 2), v_collected - COALESCE(p_order.deposit_refunded, 0));
    RETURN;
  END IF;

  IF p_order.status IN ('booked', 'packed', 'delivered') THEN
    v_charges := COALESCE(p_order.total_rent, 0) + COALESCE(p_order.deposit_required, 0);
    RETURN QUERY SELECT
      v_collected,
      v_charges,
      GREATEST(0::numeric(10, 2), v_charges - v_collected),
      0::numeric(10, 2);
    RETURN;
  END IF;

  -- Post-return settlement: returned, cleaned, closed
  v_charges := COALESCE(p_order.total_rent, 0)
             + COALESCE(p_order.late_fee, 0)
             + COALESCE(p_order.damage_charge, 0);
  v_net := v_collected - v_charges;

  IF v_net >= 0 THEN
    RETURN QUERY SELECT
      v_collected,
      v_charges,
      0::numeric(10, 2),
      GREATEST(0::numeric(10, 2), v_net - COALESCE(p_order.deposit_refunded, 0));
  ELSE
    RETURN QUERY SELECT
      v_collected,
      v_charges,
      ABS(v_net)::numeric(10, 2),
      0::numeric(10, 2);
  END IF;
END;
$$;
