-- ============================================================================
-- Om Sai Fancy Dress - Migration 005: Security Advisor Hardening & FK Indexes
-- ============================================================================
-- Moves internal SECURITY DEFINER helpers out of exposed `public` schema into
-- non-exposed `private` schema, converts authenticated RPCs to SECURITY INVOKER,
-- restricts server-only tracking/rate-limit RPCs to `service_role`, and indexes
-- all foreign keys.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1. Private Non-Exposed Auth Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = (SELECT auth.uid())
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_active = true
      AND role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_staff_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_active = true
      AND role IN ('owner', 'staff')
  );
$$;

CREATE OR REPLACE FUNCTION private.set_tracking_expiry_on_close(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  UPDATE public.tracking_links
  SET expires_at = now() + interval '30 days'
  WHERE order_id = p_order_id AND is_active = true;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Rebind RLS Policies to private.* Helpers & Explicit Deny on Rate Buckets
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR private.is_staff_or_owner());

DROP POLICY IF EXISTS profiles_insert_owner ON public.profiles;
CREATE POLICY profiles_insert_owner ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.is_owner());

DROP POLICY IF EXISTS profiles_update_owner ON public.profiles;
CREATE POLICY profiles_update_owner ON public.profiles
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

DROP POLICY IF EXISTS profiles_delete_owner ON public.profiles;
CREATE POLICY profiles_delete_owner ON public.profiles
  FOR DELETE TO authenticated
  USING (private.is_owner() AND id <> (SELECT auth.uid()));

DROP POLICY IF EXISTS shop_settings_select ON public.shop_settings;
CREATE POLICY shop_settings_select ON public.shop_settings
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS shop_settings_update_owner ON public.shop_settings;
CREATE POLICY shop_settings_update_owner ON public.shop_settings
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

DROP POLICY IF EXISTS costumes_select ON public.costumes;
CREATE POLICY costumes_select ON public.costumes
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_insert ON public.costumes;
CREATE POLICY costumes_insert ON public.costumes
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_update ON public.costumes;
CREATE POLICY costumes_update ON public.costumes
  FOR UPDATE TO authenticated
  USING (private.is_staff_or_owner())
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS costumes_delete_owner ON public.costumes;
CREATE POLICY costumes_delete_owner ON public.costumes
  FOR DELETE TO authenticated
  USING (private.is_owner());

DROP POLICY IF EXISTS stock_movements_select ON public.stock_movements;
CREATE POLICY stock_movements_select ON public.stock_movements
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS stock_movements_insert ON public.stock_movements;
CREATE POLICY stock_movements_insert ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS orders_select ON public.orders;
CREATE POLICY orders_select ON public.orders
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS orders_insert ON public.orders;
CREATE POLICY orders_insert ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS orders_update ON public.orders;
CREATE POLICY orders_update ON public.orders
  FOR UPDATE TO authenticated
  USING (private.is_staff_or_owner())
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS orders_delete_owner ON public.orders;
CREATE POLICY orders_delete_owner ON public.orders
  FOR DELETE TO authenticated
  USING (private.is_owner());

DROP POLICY IF EXISTS order_items_select ON public.order_items;
CREATE POLICY order_items_select ON public.order_items
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_items_insert ON public.order_items;
CREATE POLICY order_items_insert ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_items_update ON public.order_items;
CREATE POLICY order_items_update ON public.order_items
  FOR UPDATE TO authenticated
  USING (private.is_staff_or_owner())
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_status_history_select ON public.order_status_history;
CREATE POLICY order_status_history_select ON public.order_status_history
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;
CREATE POLICY order_status_history_insert ON public.order_status_history
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_payments_select ON public.order_payments;
CREATE POLICY order_payments_select ON public.order_payments
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS order_payments_insert ON public.order_payments;
CREATE POLICY order_payments_insert ON public.order_payments
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS tracking_links_select ON public.tracking_links;
CREATE POLICY tracking_links_select ON public.tracking_links
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

-- Staff may insert ONLY the initial tracking link for an order; Owner can insert any (e.g. regenerate)
DROP POLICY IF EXISTS tracking_links_owner_insert ON public.tracking_links;
CREATE POLICY tracking_links_insert ON public.tracking_links
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_owner()
    OR (
      private.is_staff_or_owner()
      AND NOT EXISTS (
        SELECT 1 FROM public.tracking_links existing WHERE existing.order_id = tracking_links.order_id
      )
    )
  );

DROP POLICY IF EXISTS tracking_links_owner_update ON public.tracking_links;
CREATE POLICY tracking_links_owner_update ON public.tracking_links
  FOR UPDATE TO authenticated
  USING (private.is_owner())
  WITH CHECK (private.is_owner());

DROP POLICY IF EXISTS tracking_links_owner_delete ON public.tracking_links;
CREATE POLICY tracking_links_owner_delete ON public.tracking_links
  FOR DELETE TO authenticated
  USING (private.is_owner());

DROP POLICY IF EXISTS tracking_visits_select ON public.tracking_visits;
CREATE POLICY tracking_visits_select ON public.tracking_visits
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS dashboard_notifications_select ON public.dashboard_notifications;
CREATE POLICY dashboard_notifications_select ON public.dashboard_notifications
  FOR SELECT TO authenticated
  USING (private.is_staff_or_owner());

DROP POLICY IF EXISTS dashboard_notifications_update ON public.dashboard_notifications;
CREATE POLICY dashboard_notifications_update ON public.dashboard_notifications
  FOR UPDATE TO authenticated
  USING (private.is_staff_or_owner())
  WITH CHECK (private.is_staff_or_owner());

DROP POLICY IF EXISTS rate_limit_buckets_deny_all ON public.rate_limit_buckets;
CREATE POLICY rate_limit_buckets_deny_all ON public.rate_limit_buckets
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Storage RLS Policies rebound to private.is_staff_or_owner()
DROP POLICY IF EXISTS costume_photos_staff_upload ON storage.objects;
CREATE POLICY costume_photos_staff_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'costume-photos' AND private.is_staff_or_owner());

DROP POLICY IF EXISTS costume_photos_staff_update ON storage.objects;
CREATE POLICY costume_photos_staff_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'costume-photos' AND private.is_staff_or_owner())
  WITH CHECK (bucket_id = 'costume-photos' AND private.is_staff_or_owner());

DROP POLICY IF EXISTS costume_photos_staff_delete ON storage.objects;
CREATE POLICY costume_photos_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'costume-photos' AND private.is_staff_or_owner());

-- ----------------------------------------------------------------------------
-- 3. Convert Authenticated Public RPCs to SECURITY INVOKER & Remove Public Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_tracking_token()
RETURNS text
LANGUAGE sql
VOLATILE
SECURITY INVOKER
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
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT encode(digest(p_token, 'sha256'), 'hex');
$$;

ALTER FUNCTION public.get_costume_availability(date, date, uuid) SECURITY INVOKER;
ALTER FUNCTION public.create_order_atomic(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb
) SECURITY INVOKER;
ALTER FUNCTION public.record_order_payment(
  uuid, public.payment_type, numeric, public.payment_method, text
) SECURITY INVOKER;
ALTER FUNCTION public.revoke_or_regenerate_tracking_link(uuid, text) SECURITY INVOKER;

-- Update transition_order_status to SECURITY INVOKER calling private.set_tracking_expiry_on_close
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
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_ret record;
  v_oi public.order_items%ROWTYPE;
  v_valid boolean := false;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status = p_to_status THEN
    RAISE EXCEPTION 'NO_OP: Order is already in status %', p_to_status USING ERRCODE = '22023';
  END IF;

  v_valid := (
    (v_order.status = 'booked' AND p_to_status IN ('packed', 'cancelled')) OR
    (v_order.status = 'packed' AND p_to_status IN ('delivered', 'cancelled')) OR
    (v_order.status = 'delivered' AND p_to_status = 'returned') OR
    (v_order.status = 'returned' AND p_to_status = 'cleaned') OR
    (v_order.status = 'cleaned' AND p_to_status = 'closed') OR
    (private.is_owner() AND p_to_status = 'cancelled' AND v_order.status <> 'closed')
  );

  IF NOT v_valid THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Cannot move order from % to %', v_order.status, p_to_status
      USING ERRCODE = '22023';
  END IF;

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

  IF p_to_status = 'closed' THEN
    PERFORM private.set_tracking_expiry_on_close(p_order_id);
  END IF;

  RETURN jsonb_build_object('order_id', p_order_id, 'status', p_to_status);
END;
$$;

-- Re-point remaining public functions to private.* checks before dropping public.is_*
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
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT private.is_staff_or_owner() THEN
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
    c.id AS costume_id, c.sku, c.name, c.category, c.size, c.photo_url,
    c.rent_amount, c.deposit_amount, c.total_quantity,
    GREATEST(
      0,
      c.total_quantity - c.damaged_quantity - c.lost_quantity
      - COALESCE(a.reserved_qty, 0) - COALESCE(a.rented_qty, 0) - COALESCE(a.returned_cleaning_qty, 0)
      - CASE WHEN p_start <= CURRENT_DATE THEN c.cleaning_quantity ELSE 0 END
    )::integer AS available_quantity,
    COALESCE(a.reserved_qty, 0)::integer AS reserved_quantity,
    COALESCE(a.rented_qty, 0)::integer AS rented_quantity,
    (c.cleaning_quantity + COALESCE(a.returned_cleaning_qty, 0))::integer AS cleaning_quantity,
    c.damaged_quantity, c.lost_quantity, c.low_stock_threshold,
    (
      GREATEST(
        0,
        c.total_quantity - c.damaged_quantity - c.lost_quantity
        - COALESCE(a.reserved_qty, 0) - COALESCE(a.rented_qty, 0) - COALESCE(a.returned_cleaning_qty, 0)
        - CASE WHEN p_start <= CURRENT_DATE THEN c.cleaning_quantity ELSE 0 END
      ) <= c.low_stock_threshold
    ) AS is_low_stock
  FROM public.costumes c
  LEFT JOIN active_allocations a ON a.costume_id = c.id
  WHERE c.is_active = true
  ORDER BY c.name ASC, c.size ASC;
END;
$$;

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
SECURITY INVOKER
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
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_return_date < p_pickup_date THEN
    RAISE EXCEPTION 'INVALID_DATES: Return date must be on or after pickup date' USING ERRCODE = '22023';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_ITEMS: At least one costume item is required' USING ERRCODE = '22023';
  END IF;

  SELECT array_agg(DISTINCT (elem->>'costume_id')::uuid ORDER BY (elem->>'costume_id')::uuid ASC)
  INTO v_costume_ids
  FROM jsonb_array_elements(p_items) elem;

  PERFORM 1 FROM public.costumes WHERE id = ANY(v_costume_ids) ORDER BY id ASC FOR UPDATE;

  FOR v_item IN
    SELECT (elem->>'costume_id')::uuid AS costume_id, SUM((elem->>'quantity')::integer)::integer AS req_qty
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'costume_id')::uuid
    ORDER BY (elem->>'costume_id')::uuid ASC
  LOOP
    IF v_item.req_qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QTY: Quantity must be greater than zero' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_costume FROM public.costumes WHERE id = v_item.costume_id AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'COSTUME_NOT_FOUND: Costume % does not exist or is inactive', v_item.costume_id USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(SUM(oi.quantity), 0)::integer INTO v_overlapping
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.costume_id = v_item.costume_id
      AND o.status IN ('booked', 'packed', 'delivered', 'returned')
      AND daterange(o.pickup_date, CASE WHEN o.status IN ('delivered', 'returned') THEN GREATEST(o.return_date, CURRENT_DATE) ELSE o.return_date END, '[]')
          && daterange(p_pickup_date, p_return_date, '[]');

    v_available := GREATEST(
      0,
      v_costume.total_quantity - v_costume.damaged_quantity - v_costume.lost_quantity - v_overlapping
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
    customer_type, customer_name, organization_name, customer_phone, customer_address,
    student_names, internal_notes, event_name, event_date, pickup_date, return_date,
    fulfillment_method, status, subtotal_rent, discount_amount, total_rent,
    deposit_required, advance_paid, deposit_paid, created_by, updated_by
  ) VALUES (
    p_customer_type, trim(p_customer_name), NULLIF(trim(COALESCE(p_organization_name, '')), ''),
    trim(p_customer_phone), NULLIF(trim(COALESCE(p_customer_address, '')), ''),
    NULLIF(trim(COALESCE(p_student_names, '')), ''), NULLIF(trim(COALESCE(p_internal_notes, '')), ''),
    NULLIF(trim(COALESCE(p_event_name, '')), ''), p_event_date, p_pickup_date, p_return_date,
    COALESCE(p_fulfillment_method, 'pickup'), 'booked', v_subtotal_rent, COALESCE(p_discount_amount, 0),
    v_total_rent, v_deposit_required, COALESCE(p_advance_paid, 0), COALESCE(p_deposit_paid, 0),
    v_user_id, v_user_id
  ) RETURNING * INTO v_order;

  FOR v_item IN
    SELECT (elem->>'costume_id')::uuid AS costume_id, SUM((elem->>'quantity')::integer)::integer AS req_qty
    FROM jsonb_array_elements(p_items) elem
    GROUP BY (elem->>'costume_id')::uuid
  LOOP
    SELECT * INTO v_costume FROM public.costumes WHERE id = v_item.costume_id;
    INSERT INTO public.order_items (
      order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot,
      quantity, unit_rent, unit_deposit
    ) VALUES (
      v_order.id, v_costume.id, v_costume.name, v_costume.category, v_costume.size,
      v_item.req_qty, v_costume.rent_amount, v_costume.deposit_amount
    );
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (v_order.id, NULL, 'booked', 'Order booked', v_user_id);

  IF COALESCE(p_advance_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'advance', p_advance_paid, COALESCE(p_payment_method, 'cash'), 'Booking advance', v_user_id);
  END IF;

  IF COALESCE(p_deposit_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'deposit', p_deposit_paid, COALESCE(p_payment_method, 'cash'), 'Security deposit at booking', v_user_id);
  END IF;

  v_token := public.generate_tracking_token();
  v_token_hash := public.hash_token(v_token);

  INSERT INTO public.tracking_links (order_id, token, token_hash, is_active, created_by)
  VALUES (v_order.id, v_token, v_token_hash, true, v_user_id);

  RETURN jsonb_build_object('order_id', v_order.id, 'order_number', v_order.order_number, 'tracking_token', v_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_order_id uuid,
  p_payment_type public.payment_type,
  p_amount numeric(10, 2),
  p_method public.payment_method DEFAULT 'cash',
  p_reference_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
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

CREATE OR REPLACE FUNCTION public.revoke_or_regenerate_tracking_link(
  p_order_id uuid,
  p_action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_token text;
  v_token_hash text;
  v_expires timestamptz := NULL;
BEGIN
  IF NOT private.is_owner() THEN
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

-- Drop old exposed public helper functions
DROP FUNCTION IF EXISTS public.current_user_role();
DROP FUNCTION IF EXISTS public.is_active_user();
DROP FUNCTION IF EXISTS public.is_owner();
DROP FUNCTION IF EXISTS public.is_staff_or_owner();

-- Lock down execute privileges explicitly (including revoking anon/authenticated where server-only!)
REVOKE EXECUTE ON FUNCTION public.generate_tracking_token() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_tracking_token() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.hash_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hash_token(text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_costume_availability(date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_costume_availability(date, date, uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.create_order_atomic(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.record_order_payment(
  uuid, public.payment_type, numeric, public.payment_method, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_order_payment(
  uuid, public.payment_type, numeric, public.payment_method, text
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.revoke_or_regenerate_tracking_link(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_or_regenerate_tracking_link(uuid, text) TO authenticated, service_role;

-- Server-only SECURITY DEFINER RPCs: callable ONLY by Next.js server via service_role
-- (prevents direct PostgREST bypass of bot filtering, staff exclusion & IP rate limiting)
REVOKE EXECUTE ON FUNCTION public.get_public_tracking_by_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_by_token(text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.log_tracking_visit(text, public.device_kind, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_tracking_visit(text, public.device_kind, text, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;

REVOKE EXECUTE ON FUNCTION public.get_public_showcase_costumes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_showcase_costumes() TO service_role;

-- ----------------------------------------------------------------------------
-- 4. Covering Indexes on Foreign Keys (Performance Advisor)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_costumes_created_by ON public.costumes (created_by);
CREATE INDEX IF NOT EXISTS idx_dashboard_notifications_order_id ON public.dashboard_notifications (order_id);
CREATE INDEX IF NOT EXISTS idx_order_payments_recorded_by ON public.order_payments (recorded_by);
CREATE INDEX IF NOT EXISTS idx_order_status_history_changed_by ON public.order_status_history (changed_by);
CREATE INDEX IF NOT EXISTS idx_orders_created_by ON public.orders (created_by);
CREATE INDEX IF NOT EXISTS idx_orders_updated_by ON public.orders (updated_by);
CREATE INDEX IF NOT EXISTS idx_profiles_created_by ON public.profiles (created_by);
CREATE INDEX IF NOT EXISTS idx_shop_settings_updated_by ON public.shop_settings (updated_by);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created_by ON public.stock_movements (created_by);
CREATE INDEX IF NOT EXISTS idx_stock_movements_order_id ON public.stock_movements (order_id);
CREATE INDEX IF NOT EXISTS idx_tracking_links_created_by ON public.tracking_links (created_by);
CREATE INDEX IF NOT EXISTS idx_tracking_links_revoked_by ON public.tracking_links (revoked_by);
