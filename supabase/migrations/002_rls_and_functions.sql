-- ============================================================================
-- Om Sai Fancy Dress - Migration 002: RLS Policies, Atomic RPCs & Security
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Auth & Role Helper Functions (SECURITY DEFINER, safe search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role IN ('owner', 'staff')
  );
$$;

-- Helper: generate 256-bit URL-safe random tracking token
CREATE OR REPLACE FUNCTION public.generate_tracking_token()
RETURNS text
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT rtrim(
    replace(replace(encode(gen_random_bytes(32), 'base64'), '+', '-'), '/', '_'),
    '='
  );
$$;

CREATE OR REPLACE FUNCTION public.hash_token(p_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT encode(digest(p_token, 'sha256'), 'hex');
$$;

-- ----------------------------------------------------------------------------
-- Enable & Force Row Level Security on EVERY Table
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings FORCE ROW LEVEL SECURITY;

ALTER TABLE public.costumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.costumes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.tracking_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_links FORCE ROW LEVEL SECURITY;

ALTER TABLE public.tracking_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_visits FORCE ROW LEVEL SECURITY;

ALTER TABLE public.dashboard_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dashboard_notifications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets FORCE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS Policies
-- ----------------------------------------------------------------------------

-- PROFILES
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR public.is_staff_or_owner());

DROP POLICY IF EXISTS profiles_insert_owner ON public.profiles;
CREATE POLICY profiles_insert_owner ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS profiles_update_owner ON public.profiles;
CREATE POLICY profiles_update_owner ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS profiles_delete_owner ON public.profiles;
CREATE POLICY profiles_delete_owner ON public.profiles
  FOR DELETE TO authenticated
  USING (public.is_owner() AND id <> (SELECT auth.uid()));

-- SHOP SETTINGS
DROP POLICY IF EXISTS shop_settings_select ON public.shop_settings;
CREATE POLICY shop_settings_select ON public.shop_settings
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS shop_settings_update_owner ON public.shop_settings;
CREATE POLICY shop_settings_update_owner ON public.shop_settings
  FOR UPDATE TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- COSTUMES
DROP POLICY IF EXISTS costumes_select ON public.costumes;
CREATE POLICY costumes_select ON public.costumes
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_insert ON public.costumes;
CREATE POLICY costumes_insert ON public.costumes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_update ON public.costumes;
CREATE POLICY costumes_update ON public.costumes
  FOR UPDATE TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_delete_owner ON public.costumes;
CREATE POLICY costumes_delete_owner ON public.costumes
  FOR DELETE TO authenticated
  USING (public.is_owner());

-- STOCK MOVEMENTS
DROP POLICY IF EXISTS stock_movements_select ON public.stock_movements;
CREATE POLICY stock_movements_select ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS stock_movements_insert ON public.stock_movements;
CREATE POLICY stock_movements_insert ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

-- ORDERS (Staff can read/create/update; never hard-delete)
DROP POLICY IF EXISTS orders_select ON public.orders;
CREATE POLICY orders_select ON public.orders
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS orders_insert ON public.orders;
CREATE POLICY orders_insert ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS orders_update ON public.orders;
CREATE POLICY orders_update ON public.orders
  FOR UPDATE TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS orders_delete_owner ON public.orders;
CREATE POLICY orders_delete_owner ON public.orders
  FOR DELETE TO authenticated
  USING (public.is_owner());

-- ORDER ITEMS
DROP POLICY IF EXISTS order_items_select ON public.order_items;
CREATE POLICY order_items_select ON public.order_items
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS order_items_insert ON public.order_items;
CREATE POLICY order_items_insert ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS order_items_update ON public.order_items;
CREATE POLICY order_items_update ON public.order_items
  FOR UPDATE TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

-- ORDER STATUS HISTORY
DROP POLICY IF EXISTS order_status_history_select ON public.order_status_history;
CREATE POLICY order_status_history_select ON public.order_status_history
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;
CREATE POLICY order_status_history_insert ON public.order_status_history
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

-- ORDER PAYMENTS
DROP POLICY IF EXISTS order_payments_select ON public.order_payments;
CREATE POLICY order_payments_select ON public.order_payments
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS order_payments_insert ON public.order_payments;
CREATE POLICY order_payments_insert ON public.order_payments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_or_owner());

-- TRACKING LINKS (Staff can SELECT; ONLY Owner can insert/update/delete directly)
DROP POLICY IF EXISTS tracking_links_select ON public.tracking_links;
CREATE POLICY tracking_links_select ON public.tracking_links
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS tracking_links_owner_manage ON public.tracking_links;
DROP POLICY IF EXISTS tracking_links_owner_insert ON public.tracking_links;
CREATE POLICY tracking_links_owner_insert ON public.tracking_links
  FOR INSERT TO authenticated
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS tracking_links_owner_update ON public.tracking_links;
CREATE POLICY tracking_links_owner_update ON public.tracking_links
  FOR UPDATE TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS tracking_links_owner_delete ON public.tracking_links;
CREATE POLICY tracking_links_owner_delete ON public.tracking_links
  FOR DELETE TO authenticated
  USING (public.is_owner());

-- TRACKING VISITS
DROP POLICY IF EXISTS tracking_visits_select ON public.tracking_visits;
CREATE POLICY tracking_visits_select ON public.tracking_visits
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

-- DASHBOARD NOTIFICATIONS
DROP POLICY IF EXISTS dashboard_notifications_select ON public.dashboard_notifications;
CREATE POLICY dashboard_notifications_select ON public.dashboard_notifications
  FOR SELECT TO authenticated
  USING (public.is_staff_or_owner());

DROP POLICY IF EXISTS dashboard_notifications_update ON public.dashboard_notifications;
CREATE POLICY dashboard_notifications_update ON public.dashboard_notifications
  FOR UPDATE TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

-- RATE LIMIT BUCKETS: No direct policies => denied for all roles except SECURITY DEFINER RPCs.

-- ----------------------------------------------------------------------------
-- RPC 1: Date-Range Costume Availability & 6-Status Unit Breakdown
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_costume_availability(
  p_start date DEFAULT CURRENT_DATE,
  p_end date DEFAULT CURRENT_DATE,
  p_exclude_order_id uuid DEFAULT NULL
)
RETURNS TABLE (
  costume_id uuid,
  sku text,
  name text,
  category public.costume_category,
  size public.costume_size,
  photo_url text,
  rent_amount numeric(10, 2),
  deposit_amount numeric(10, 2),
  total_quantity integer,
  available_quantity integer,
  reserved_quantity integer,
  rented_quantity integer,
  cleaning_quantity integer,
  damaged_quantity integer,
  lost_quantity integer,
  low_stock_threshold integer,
  is_low_stock boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_end < p_start THEN
    RAISE EXCEPTION 'INVALID_DATES: return date cannot precede pickup date' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH active_allocations AS (
    SELECT
      oi.costume_id,
      COALESCE(SUM(oi.quantity) FILTER (
        WHERE o.status IN ('booked', 'packed')
          AND daterange(o.pickup_date, o.return_date, '[]') && daterange(p_start, p_end, '[]')
      ), 0)::integer AS reserved_qty,
      COALESCE(SUM(oi.quantity) FILTER (
        WHERE o.status = 'delivered'
          AND daterange(o.pickup_date, GREATEST(o.return_date, CURRENT_DATE), '[]') && daterange(p_start, p_end, '[]')
      ), 0)::integer AS rented_qty,
      COALESCE(SUM(oi.quantity) FILTER (
        WHERE o.status = 'returned'
          AND daterange(o.pickup_date, GREATEST(o.return_date, CURRENT_DATE), '[]') && daterange(p_start, p_end, '[]')
      ), 0)::integer AS returned_cleaning_qty
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.status IN ('booked', 'packed', 'delivered', 'returned')
      AND (p_exclude_order_id IS NULL OR o.id <> p_exclude_order_id)
    GROUP BY oi.costume_id
  )
  SELECT
    c.id AS costume_id,
    c.sku,
    c.name,
    c.category,
    c.size,
    c.photo_url,
    c.rent_amount,
    c.deposit_amount,
    c.total_quantity,
    GREATEST(
      0,
      c.total_quantity
      - c.damaged_quantity
      - c.lost_quantity
      - COALESCE(a.reserved_qty, 0)
      - COALESCE(a.rented_qty, 0)
      - COALESCE(a.returned_cleaning_qty, 0)
      - CASE WHEN p_start <= CURRENT_DATE THEN c.cleaning_quantity ELSE 0 END
    )::integer AS available_quantity,
    COALESCE(a.reserved_qty, 0)::integer AS reserved_quantity,
    COALESCE(a.rented_qty, 0)::integer AS rented_quantity,
    (c.cleaning_quantity + COALESCE(a.returned_cleaning_qty, 0))::integer AS cleaning_quantity,
    c.damaged_quantity,
    c.lost_quantity,
    c.low_stock_threshold,
    (
      GREATEST(
        0,
        c.total_quantity
        - c.damaged_quantity
        - c.lost_quantity
        - COALESCE(a.reserved_qty, 0)
        - COALESCE(a.rented_qty, 0)
        - COALESCE(a.returned_cleaning_qty, 0)
        - CASE WHEN p_start <= CURRENT_DATE THEN c.cleaning_quantity ELSE 0 END
      ) <= c.low_stock_threshold
    ) AS is_low_stock
  FROM public.costumes c
  LEFT JOIN active_allocations a ON a.costume_id = c.id
  WHERE c.is_active = true
  ORDER BY c.name ASC, c.size ASC;
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 2: Concurrency-Safe Atomic Order Creation (Blocks Double Booking!)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_customer_type public.customer_type,
  p_customer_name text,
  p_organization_name text,
  p_customer_phone text,
  p_customer_address text,
  p_student_names text,
  p_internal_notes text,
  p_event_name text,
  p_event_date date,
  p_pickup_date date,
  p_return_date date,
  p_fulfillment_method public.fulfillment_method,
  p_discount_amount numeric(10, 2),
  p_advance_paid numeric(10, 2),
  p_deposit_paid numeric(10, 2),
  p_payment_method public.payment_method,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_item record;
  v_costume public.costumes%ROWTYPE;
  v_overlapping integer;
  v_available integer;
  v_subtotal_rent numeric(10, 2) := 0;
  v_deposit_required numeric(10, 2) := 0;
  v_total_rent numeric(10, 2) := 0;
  v_order public.orders%ROWTYPE;
  v_token text;
  v_token_hash text;
  v_costume_ids uuid[];
BEGIN
  IF NOT public.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_return_date < p_pickup_date THEN
    RAISE EXCEPTION 'INVALID_DATES: Return date must be on or after pickup date' USING ERRCODE = '22023';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_ITEMS: At least one costume item is required' USING ERRCODE = '22023';
  END IF;

  -- Aggregate requested quantities per costume and collect sorted UUIDs
  SELECT array_agg(DISTINCT (elem->>'costume_id')::uuid ORDER BY (elem->>'costume_id')::uuid ASC)
  INTO v_costume_ids
  FROM jsonb_array_elements(p_items) elem;

  -- Lock all involved costume rows in deterministic UUID order to prevent both
  -- concurrent double-booking AND deadlocks.
  PERFORM 1
  FROM public.costumes
  WHERE id = ANY(v_costume_ids)
  ORDER BY id ASC
  FOR UPDATE;

  -- Validate availability for every requested costume inside the locked transaction
  FOR v_item IN
    SELECT
      (elem->>'costume_id')::uuid AS costume_id,
      SUM((elem->>'quantity')::integer)::integer AS req_qty
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'costume_id')::uuid
    ORDER BY (elem->>'costume_id')::uuid ASC
  LOOP
    IF v_item.req_qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QTY: Quantity must be greater than zero' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_costume
    FROM public.costumes
    WHERE id = v_item.costume_id AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'COSTUME_NOT_FOUND: Costume % does not exist or is inactive', v_item.costume_id USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(SUM(oi.quantity), 0)::integer
    INTO v_overlapping
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.costume_id = v_item.costume_id
      AND o.status IN ('booked', 'packed', 'delivered', 'returned')
      AND daterange(
            o.pickup_date,
            CASE WHEN o.status IN ('delivered', 'returned') THEN GREATEST(o.return_date, CURRENT_DATE) ELSE o.return_date END,
            '[]'
          ) && daterange(p_pickup_date, p_return_date, '[]');

    v_available := GREATEST(
      0,
      v_costume.total_quantity
      - v_costume.damaged_quantity
      - v_costume.lost_quantity
      - v_overlapping
      - CASE WHEN p_pickup_date <= CURRENT_DATE THEN v_costume.cleaning_quantity ELSE 0 END
    );

    IF v_available < v_item.req_qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: % (%) has only % available for % to % (requested %)',
        v_costume.name, v_costume.size, v_available, p_pickup_date, p_return_date, v_item.req_qty
        USING ERRCODE = 'P0001';
    END IF;

    v_subtotal_rent := v_subtotal_rent + (v_costume.rent_amount * v_item.req_qty);
    v_deposit_required := v_deposit_required + (v_costume.deposit_amount * v_item.req_qty);
  END LOOP;

  v_total_rent := GREATEST(0, v_subtotal_rent - COALESCE(p_discount_amount, 0));

  INSERT INTO public.orders (
    customer_type,
    customer_name,
    organization_name,
    customer_phone,
    customer_address,
    student_names,
    internal_notes,
    event_name,
    event_date,
    pickup_date,
    return_date,
    fulfillment_method,
    status,
    subtotal_rent,
    discount_amount,
    total_rent,
    deposit_required,
    advance_paid,
    deposit_paid,
    created_by,
    updated_by
  ) VALUES (
    p_customer_type,
    trim(p_customer_name),
    NULLIF(trim(COALESCE(p_organization_name, '')), ''),
    trim(p_customer_phone),
    NULLIF(trim(COALESCE(p_customer_address, '')), ''),
    NULLIF(trim(COALESCE(p_student_names, '')), ''),
    NULLIF(trim(COALESCE(p_internal_notes, '')), ''),
    NULLIF(trim(COALESCE(p_event_name, '')), ''),
    p_event_date,
    p_pickup_date,
    p_return_date,
    COALESCE(p_fulfillment_method, 'pickup'),
    'booked',
    v_subtotal_rent,
    COALESCE(p_discount_amount, 0),
    v_total_rent,
    v_deposit_required,
    COALESCE(p_advance_paid, 0),
    COALESCE(p_deposit_paid, 0),
    v_user_id,
    v_user_id
  )
  RETURNING * INTO v_order;

  -- Insert aggregated order items with immutable price/name snapshots
  FOR v_item IN
    SELECT
      (elem->>'costume_id')::uuid AS costume_id,
      SUM((elem->>'quantity')::integer)::integer AS req_qty
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'costume_id')::uuid
  LOOP
    SELECT * INTO v_costume FROM public.costumes WHERE id = v_item.costume_id;

    INSERT INTO public.order_items (
      order_id,
      costume_id,
      costume_name_snapshot,
      category_snapshot,
      size_snapshot,
      quantity,
      unit_rent,
      unit_deposit
    ) VALUES (
      v_order.id,
      v_costume.id,
      v_costume.name,
      v_costume.category,
      v_costume.size,
      v_item.req_qty,
      v_costume.rent_amount,
      v_costume.deposit_amount
    );
  END LOOP;

  -- Initial status history
  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (v_order.id, NULL, 'booked', 'Order booked', v_user_id);

  -- Initial payment ledger rows
  IF COALESCE(p_advance_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'advance', p_advance_paid, COALESCE(p_payment_method, 'cash'), 'Booking advance', v_user_id);
  END IF;

  IF COALESCE(p_deposit_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'deposit', p_deposit_paid, COALESCE(p_payment_method, 'cash'), 'Security deposit at booking', v_user_id);
  END IF;

  -- Generate unguessable 256-bit tracking link
  v_token := public.generate_tracking_token();
  v_token_hash := public.hash_token(v_token);

  INSERT INTO public.tracking_links (order_id, token, token_hash, is_active, created_by)
  VALUES (v_order.id, v_token, v_token_hash, true, v_user_id);

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'tracking_token', v_token
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 3: Order Status Transition + Return Damage/Loss + 30-Day Link Expiry
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id uuid,
  p_to_status public.order_status,
  p_note text DEFAULT NULL,
  p_late_fee numeric(10, 2) DEFAULT NULL,
  p_damage_charge numeric(10, 2) DEFAULT NULL,
  p_deposit_refunded numeric(10, 2) DEFAULT NULL,
  p_refund_method public.payment_method DEFAULT 'cash',
  p_return_items jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_ret record;
  v_oi public.order_items%ROWTYPE;
  v_valid boolean := false;
BEGIN
  IF NOT public.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status = p_to_status THEN
    RAISE EXCEPTION 'NO_OP: Order is already in status %', p_to_status USING ERRCODE = '22023';
  END IF;

  -- Legal state machine transitions
  v_valid := (
    (v_order.status = 'booked' AND p_to_status IN ('packed', 'cancelled')) OR
    (v_order.status = 'packed' AND p_to_status IN ('delivered', 'cancelled')) OR
    (v_order.status = 'delivered' AND p_to_status = 'returned') OR
    (v_order.status = 'returned' AND p_to_status = 'cleaned') OR
    (v_order.status = 'cleaned' AND p_to_status = 'closed') OR
    (public.is_owner() AND p_to_status = 'cancelled' AND v_order.status <> 'closed')
  );

  IF NOT v_valid THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Cannot move order from % to %', v_order.status, p_to_status
      USING ERRCODE = '22023';
  END IF;

  -- Apply per-item return inspection when moving to returned
  IF p_to_status = 'returned' AND p_return_items IS NOT NULL AND jsonb_typeof(p_return_items) = 'array' THEN
    FOR v_ret IN
      SELECT
        (elem->>'order_item_id')::uuid AS order_item_id,
        COALESCE((elem->>'returned_quantity')::integer, 0) AS returned_qty,
        COALESCE((elem->>'damaged_quantity')::integer, 0) AS damaged_qty,
        COALESCE((elem->>'lost_quantity')::integer, 0) AS lost_qty
      FROM jsonb_array_elements(p_return_items) elem
    LOOP
      SELECT * INTO v_oi FROM public.order_items WHERE id = v_ret.order_item_id AND order_id = p_order_id;
      IF FOUND THEN
        UPDATE public.order_items
        SET
          returned_quantity = LEAST(quantity, GREATEST(0, v_ret.returned_qty)),
          damaged_quantity = LEAST(quantity, GREATEST(0, v_ret.damaged_qty)),
          lost_quantity = LEAST(quantity, GREATEST(0, v_ret.lost_qty))
        WHERE id = v_oi.id;

        IF v_ret.damaged_qty > 0 THEN
          UPDATE public.costumes
          SET damaged_quantity = LEAST(total_quantity - lost_quantity - cleaning_quantity, damaged_quantity + v_ret.damaged_qty)
          WHERE id = v_oi.costume_id;

          INSERT INTO public.stock_movements (costume_id, order_id, movement_type, quantity_delta, note, created_by)
          VALUES (v_oi.costume_id, p_order_id, 'marked_damaged', v_ret.damaged_qty, COALESCE(p_note, 'Damaged on return'), v_user_id);
        END IF;

        IF v_ret.lost_qty > 0 THEN
          UPDATE public.costumes
          SET lost_quantity = LEAST(total_quantity - damaged_quantity - cleaning_quantity, lost_quantity + v_ret.lost_qty)
          WHERE id = v_oi.costume_id;

          INSERT INTO public.stock_movements (costume_id, order_id, movement_type, quantity_delta, note, created_by)
          VALUES (v_oi.costume_id, p_order_id, 'marked_lost', v_ret.lost_qty, COALESCE(p_note, 'Lost on return'), v_user_id);
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Update order status, timestamps, and optional settlement charges
  UPDATE public.orders
  SET
    status = p_to_status,
    packed_at = CASE WHEN p_to_status = 'packed' THEN now() ELSE packed_at END,
    delivered_at = CASE WHEN p_to_status = 'delivered' THEN now() ELSE delivered_at END,
    returned_at = CASE WHEN p_to_status = 'returned' THEN now() ELSE returned_at END,
    cleaned_at = CASE WHEN p_to_status = 'cleaned' THEN now() ELSE cleaned_at END,
    closed_at = CASE WHEN p_to_status = 'closed' THEN now() ELSE closed_at END,
    cancelled_at = CASE WHEN p_to_status = 'cancelled' THEN now() ELSE cancelled_at END,
    cancel_reason = CASE WHEN p_to_status = 'cancelled' THEN COALESCE(p_note, cancel_reason) ELSE cancel_reason END,
    late_fee = COALESCE(p_late_fee, late_fee),
    damage_charge = COALESCE(p_damage_charge, damage_charge),
    deposit_refunded = CASE
      WHEN p_deposit_refunded IS NOT NULL AND p_deposit_refunded > 0
      THEN deposit_refunded + p_deposit_refunded
      ELSE deposit_refunded
    END,
    updated_by = v_user_id
  WHERE id = p_order_id;

  IF p_deposit_refunded IS NOT NULL AND p_deposit_refunded > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (p_order_id, 'deposit_refund', p_deposit_refunded, COALESCE(p_refund_method, 'cash'), COALESCE(p_note, 'Security deposit refund'), v_user_id);
  END IF;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (p_order_id, v_order.status, p_to_status, NULLIF(trim(COALESCE(p_note, '')), ''), v_user_id);

  -- Automatic 30-day post-close expiry on active tracking links
  IF p_to_status = 'closed' THEN
    UPDATE public.tracking_links
    SET expires_at = now() + interval '30 days'
    WHERE order_id = p_order_id AND is_active = true;
  END IF;

  RETURN jsonb_build_object('order_id', p_order_id, 'status', p_to_status);
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 4: Record Payment / Refund
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_order_id uuid,
  p_payment_type public.payment_type,
  p_amount numeric(10, 2),
  p_method public.payment_method DEFAULT 'cash',
  p_reference_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
  VALUES (p_order_id, p_payment_type, p_amount, COALESCE(p_method, 'cash'), NULLIF(trim(COALESCE(p_reference_note, '')), ''), v_user_id);

  UPDATE public.orders
  SET
    advance_paid = advance_paid + CASE WHEN p_payment_type = 'advance' THEN p_amount ELSE 0 END,
    deposit_paid = deposit_paid + CASE WHEN p_payment_type = 'deposit' THEN p_amount ELSE 0 END,
    additional_rent_paid = additional_rent_paid + CASE WHEN p_payment_type = 'balance' THEN p_amount ELSE 0 END,
    late_fee = late_fee + CASE WHEN p_payment_type = 'late_fee' THEN p_amount ELSE 0 END,
    damage_charge = damage_charge + CASE WHEN p_payment_type = 'damage_charge' THEN p_amount ELSE 0 END,
    deposit_refunded = deposit_refunded + CASE WHEN p_payment_type = 'deposit_refund' THEN p_amount ELSE 0 END,
    updated_by = v_user_id
  WHERE id = p_order_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 5: Owner-Only Revoke or Regenerate Tracking Link
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.revoke_or_regenerate_tracking_link(
  p_order_id uuid,
  p_action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_token text;
  v_token_hash text;
  v_expires timestamptz := NULL;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Only Owner can revoke or regenerate tracking links' USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('revoke', 'regenerate') THEN
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.tracking_links
  SET is_active = false, revoked_at = now(), revoked_by = v_user_id
  WHERE order_id = p_order_id AND is_active = true;

  IF p_action = 'revoke' THEN
    RETURN jsonb_build_object('action', 'revoked', 'token', NULL);
  END IF;

  IF v_order.status = 'closed' AND v_order.closed_at IS NOT NULL THEN
    v_expires := v_order.closed_at + interval '30 days';
  END IF;

  v_token := public.generate_tracking_token();
  v_token_hash := public.hash_token(v_token);

  INSERT INTO public.tracking_links (order_id, token, token_hash, is_active, expires_at, created_by)
  VALUES (p_order_id, v_token, v_token_hash, true, v_expires, v_user_id);

  RETURN jsonb_build_object('action', 'regenerated', 'token', v_token, 'expires_at', v_expires);
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 6: Public Non-PII Tracking Lookup (Zero PII Physically Returned!)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_tracking_by_token(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.tracking_links%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_shop public.shop_settings%ROWTYPE;
  v_bal record;
  v_items jsonb;
  v_timeline jsonb;
BEGIN
  SELECT * INTO v_shop FROM public.shop_settings WHERE id = 1;

  SELECT * INTO v_link
  FROM public.tracking_links
  WHERE token_hash = p_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'state', 'not_found',
      'shop_name', COALESCE(v_shop.shop_name, 'Om Sai Fancy Dress'),
      'shop_phone', v_shop.public_phone,
      'shop_whatsapp', v_shop.whatsapp_number
    );
  END IF;

  IF NOT v_link.is_active OR v_link.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'state', 'revoked',
      'shop_name', COALESCE(v_shop.shop_name, 'Om Sai Fancy Dress'),
      'shop_phone', v_shop.public_phone,
      'shop_whatsapp', v_shop.whatsapp_number
    );
  END IF;

  IF v_link.expires_at IS NOT NULL AND v_link.expires_at < now() THEN
    RETURN jsonb_build_object(
      'state', 'expired',
      'shop_name', COALESCE(v_shop.shop_name, 'Om Sai Fancy Dress'),
      'shop_phone', v_shop.public_phone,
      'shop_whatsapp', v_shop.whatsapp_number
    );
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_link.order_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('state', 'not_found');
  END IF;

  SELECT * INTO v_bal FROM public.compute_order_balance(v_order);

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'name', oi.costume_name_snapshot,
    'category', oi.category_snapshot,
    'size', oi.size_snapshot,
    'quantity', oi.quantity
  ) ORDER BY oi.created_at ASC), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  -- Strictly status + timestamp ONLY (never internal notes or staff IDs)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'status', h.to_status,
    'at', h.created_at
  ) ORDER BY h.created_at ASC), '[]'::jsonb)
  INTO v_timeline
  FROM public.order_status_history h
  WHERE h.order_id = v_order.id;

  -- NOTE: Deliberately excludes customer_address, customer_phone, student_names, internal_notes.
  RETURN jsonb_build_object(
    'state', 'ok',
    'order_number', v_order.order_number,
    'customer_type', v_order.customer_type,
    'status', v_order.status,
    'event_name', v_order.event_name,
    'event_date', v_order.event_date,
    'pickup_date', v_order.pickup_date,
    'return_date', v_order.return_date,
    'fulfillment_method', v_order.fulfillment_method,
    'items', v_items,
    'timeline', v_timeline,
    'total_rent', v_order.total_rent,
    'deposit_required', v_order.deposit_required,
    'balance_due', v_bal.balance_due,
    'refundable_deposit', v_bal.refundable_deposit,
    'expires_at', v_link.expires_at,
    'shop_name', COALESCE(v_shop.shop_name, 'Om Sai Fancy Dress'),
    'shop_phone', v_shop.public_phone,
    'shop_whatsapp', v_shop.whatsapp_number
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 7: Log Genuine Client Tracking Visit + Atomic First-Open Realtime Alert
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_tracking_visit(
  p_token_hash text,
  p_device_type public.device_kind,
  p_browser_family text,
  p_ip_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.tracking_links%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_is_first boolean := false;
BEGIN
  SELECT * INTO v_link
  FROM public.tracking_links
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND OR NOT v_link.is_active OR v_link.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object('counted', false, 'reason', 'inactive');
  END IF;

  IF v_link.expires_at IS NOT NULL AND v_link.expires_at < now() THEN
    RETURN jsonb_build_object('counted', false, 'reason', 'expired');
  END IF;

  v_is_first := (v_link.first_opened_at IS NULL);

  UPDATE public.tracking_links
  SET
    first_opened_at = COALESCE(first_opened_at, now()),
    last_opened_at = now(),
    total_views = total_views + 1
  WHERE id = v_link.id;

  INSERT INTO public.tracking_visits (
    tracking_link_id,
    order_id,
    device_type,
    browser_family,
    ip_hash,
    is_first_open
  ) VALUES (
    v_link.id,
    v_link.order_id,
    COALESCE(p_device_type, 'unknown'),
    NULLIF(left(COALESCE(p_browser_family, ''), 40), ''),
    p_ip_hash,
    v_is_first
  );

  IF v_is_first THEN
    SELECT * INTO v_order FROM public.orders WHERE id = v_link.order_id;
    INSERT INTO public.dashboard_notifications (type, order_id, title, body, metadata)
    VALUES (
      'tracking_first_open',
      v_order.id,
      'Tracking link opened: ' || v_order.order_number,
      COALESCE(v_order.organization_name, v_order.customer_name) || ' opened their order tracking page (' || COALESCE(p_device_type::text, 'unknown') || ').',
      jsonb_build_object(
        'order_number', v_order.order_number,
        'device_type', COALESCE(p_device_type::text, 'unknown'),
        'opened_at', now()
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'counted', true,
    'is_first_open', v_is_first,
    'total_views', v_link.total_views + 1
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 8: Atomic Serverless-Safe Rate Limiter
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.rate_limit_buckets%ROWTYPE;
  v_elapsed numeric;
BEGIN
  INSERT INTO public.rate_limit_buckets (bucket_key, request_count, window_started_at)
  VALUES (p_bucket_key, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    request_count = CASE
      WHEN EXTRACT(EPOCH FROM (v_now - public.rate_limit_buckets.window_started_at)) >= p_window_seconds
      THEN 1
      ELSE public.rate_limit_buckets.request_count + 1
    END,
    window_started_at = CASE
      WHEN EXTRACT(EPOCH FROM (v_now - public.rate_limit_buckets.window_started_at)) >= p_window_seconds
      THEN v_now
      ELSE public.rate_limit_buckets.window_started_at
    END
  RETURNING * INTO v_row;

  v_elapsed := EXTRACT(EPOCH FROM (v_now - v_row.window_started_at));

  IF v_row.request_count > p_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after', GREATEST(1, CEIL(p_window_seconds - v_elapsed)::integer)
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', GREATEST(0, p_limit - v_row.request_count),
    'retry_after', 0
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- RPC 9: Public Landing Showcase (Featured Costumes Without Stock Quantities)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_showcase_costumes()
RETURNS TABLE (
  id uuid,
  name text,
  category public.costume_category,
  size public.costume_size,
  rent_amount numeric(10, 2),
  photo_url text,
  description text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name, category, size, rent_amount, photo_url, description
  FROM public.costumes
  WHERE is_active = true AND is_featured = true
  ORDER BY created_at DESC
  LIMIT 8;
$$;

-- Explicit Table & Function Grants (Least Privilege)
REVOKE ALL ON public.rate_limit_buckets FROM anon, authenticated;
REVOKE ALL ON public.profiles, public.shop_settings, public.costumes, public.stock_movements,
  public.orders, public.order_items, public.order_status_history, public.order_payments,
  public.tracking_links, public.tracking_visits, public.dashboard_notifications FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.shop_settings, public.costumes,
  public.stock_movements, public.orders, public.order_items, public.order_status_history,
  public.order_payments, public.tracking_links, public.tracking_visits, public.dashboard_notifications
  TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.order_number_seq TO authenticated;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated;
REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
REVOKE ALL ON FUNCTION public.is_staff_or_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff_or_owner() TO authenticated;
REVOKE ALL ON FUNCTION public.generate_tracking_token() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_tracking_token() TO authenticated;
REVOKE ALL ON FUNCTION public.hash_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hash_token(text) TO authenticated;

-- Explicit RPC Execute Grants
REVOKE ALL ON FUNCTION public.get_costume_availability(date, date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_costume_availability(date, date, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.create_order_atomic(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb
) TO authenticated;

REVOKE ALL ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) TO authenticated;

REVOKE ALL ON FUNCTION public.record_order_payment(
  uuid, public.payment_type, numeric, public.payment_method, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_order_payment(
  uuid, public.payment_type, numeric, public.payment_method, text
) TO authenticated;

REVOKE ALL ON FUNCTION public.revoke_or_regenerate_tracking_link(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_or_regenerate_tracking_link(uuid, text) TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_public_tracking_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_tracking_visit(text, public.device_kind, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_showcase_costumes() TO anon, authenticated;
