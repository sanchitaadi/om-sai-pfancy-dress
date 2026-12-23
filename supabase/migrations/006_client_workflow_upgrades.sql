-- ============================================================================
-- Om Sai Fancy Dress - Migration 006: Client Workflow Upgrades (Additive, Zero-DROP)
-- ============================================================================
-- 1. Custom free-text costume sizes (size_label) + automatic size_category
-- 2. Costume purchasing rate (purchase_amount) + rental vs purchase line items
-- 3. School orders default to ₹0 security deposit; individual orders support
--    editable rent, security deposit, total, booking amt, and balance amt
-- 4. Create Order supports initial status 'booked' OR 'delivered'
-- 5. Teacher / Dance groups under an order + per-dress individual Packed toggle
--    and group-wise status tracking
-- 6. Concurrency-safe Edit Order RPC (dates, quantities, dresses, groups, rates)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Custom Free-Text Size, Auto Size Category & Purchasing Rate on Costumes
-- ----------------------------------------------------------------------------
ALTER TABLE public.costumes
  ADD COLUMN IF NOT EXISTS size_label text,
  ADD COLUMN IF NOT EXISTS size_category text NOT NULL DEFAULT 'custom',
  ADD COLUMN IF NOT EXISTS purchase_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (purchase_amount >= 0);

UPDATE public.costumes
SET
  size_label = COALESCE(
    NULLIF(trim(COALESCE(size_label, '')), ''),
    CASE size::text
      WHEN 'kids_2_4' THEN 'Kids 2–4 yrs'
      WHEN 'kids_5_7' THEN 'Kids 5–7 yrs'
      WHEN 'kids_8_10' THEN 'Kids 8–10 yrs'
      WHEN 'kids_11_13' THEN 'Kids 11–13 yrs'
      WHEN 'free_size' THEN 'Free Size'
      ELSE size::text
    END
  ),
  size_category = CASE
    WHEN size_category <> 'custom' THEN size_category
    WHEN size::text = 'kids_2_4' THEN 'toddler'
    WHEN size::text = 'kids_5_7' THEN 'kids_junior'
    WHEN size::text = 'kids_8_10' THEN 'kids_senior'
    WHEN size::text IN ('kids_11_13', 'XS') THEN 'pre_teen'
    WHEN size::text IN ('S', 'M', 'L', 'XL', 'XXL') THEN 'adult'
    WHEN size::text = 'free_size' THEN 'free_size'
    ELSE 'custom'
  END,
  purchase_amount = CASE
    WHEN purchase_amount = 0 THEN ROUND(rent_amount * 4, 0)
    ELSE purchase_amount
  END;

CREATE INDEX IF NOT EXISTS idx_costumes_size_category ON public.costumes (size_category);

-- ----------------------------------------------------------------------------
-- 2. Teacher / Dance Groups Table (Order Groups) + RLS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  group_name text NOT NULL CHECK (char_length(trim(group_name)) >= 1),
  teacher_name text,
  notes text,
  status public.order_status NOT NULL DEFAULT 'booked',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_order_groups_updated_at'
  ) THEN
    CREATE TRIGGER trg_order_groups_updated_at
      BEFORE UPDATE ON public.order_groups
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_order_groups_order_sort
  ON public.order_groups (order_id, sort_order, created_at);

ALTER TABLE public.order_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_groups FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.order_groups FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_groups TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_groups' AND policyname = 'order_groups_select') THEN
    CREATE POLICY order_groups_select ON public.order_groups FOR SELECT TO authenticated USING (private.is_staff_or_owner());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_groups' AND policyname = 'order_groups_insert') THEN
    CREATE POLICY order_groups_insert ON public.order_groups FOR INSERT TO authenticated WITH CHECK (private.is_staff_or_owner());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_groups' AND policyname = 'order_groups_update') THEN
    CREATE POLICY order_groups_update ON public.order_groups FOR UPDATE TO authenticated USING (private.is_staff_or_owner()) WITH CHECK (private.is_staff_or_owner());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_groups' AND policyname = 'order_groups_delete') THEN
    CREATE POLICY order_groups_delete ON public.order_groups FOR DELETE TO authenticated USING (private.is_staff_or_owner());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Per-Dress Packing, Group Link, Size Label & Rate Type on Order Items
-- ----------------------------------------------------------------------------
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES public.order_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS size_label text,
  ADD COLUMN IF NOT EXISTS rate_type text NOT NULL DEFAULT 'rental' CHECK (rate_type IN ('rental', 'purchase')),
  ADD COLUMN IF NOT EXISTS is_packed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS packed_at timestamptz,
  ADD COLUMN IF NOT EXISTS item_status public.order_status NOT NULL DEFAULT 'booked',
  ADD COLUMN IF NOT EXISTS stock_deducted boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_order_items_group_id ON public.order_items (group_id);

UPDATE public.order_items oi
SET
  size_label = COALESCE(
    NULLIF(trim(COALESCE(oi.size_label, '')), ''),
    c.size_label,
    CASE oi.size_snapshot::text
      WHEN 'kids_2_4' THEN 'Kids 2–4 yrs'
      WHEN 'kids_5_7' THEN 'Kids 5–7 yrs'
      WHEN 'kids_8_10' THEN 'Kids 8–10 yrs'
      WHEN 'kids_11_13' THEN 'Kids 11–13 yrs'
      WHEN 'free_size' THEN 'Free Size'
      ELSE oi.size_snapshot::text
    END
  ),
  item_status = o.status,
  is_packed = (o.status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed')),
  packed_at = CASE
    WHEN o.status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed')
    THEN COALESCE(o.packed_at, o.delivered_at, o.updated_at)
    ELSE NULL
  END
FROM public.orders o, public.costumes c
WHERE o.id = oi.order_id AND c.id = oi.costume_id;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'order_items_delete') THEN
    CREATE POLICY order_items_delete ON public.order_items
      FOR DELETE TO authenticated
      USING (private.is_staff_or_owner());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. RPC: Create Order Atomic v2 (Booked/Delivered, Groups, Rental/Purchase,
--    School = ₹0 Deposit, Individual Editable Deposit)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order_atomic_v2(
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
  p_items jsonb,
  p_initial_status public.order_status DEFAULT 'booked',
  p_groups jsonb DEFAULT '[]'::jsonb,
  p_deposit_override numeric(10, 2) DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_item record;
  v_line record;
  v_grp record;
  v_costume public.costumes%ROWTYPE;
  v_overlapping integer;
  v_available integer;
  v_subtotal_rent numeric(10, 2) := 0;
  v_deposit_required numeric(10, 2) := 0;
  v_total_rent numeric(10, 2) := 0;
  v_unit_rate numeric(10, 2);
  v_unit_deposit numeric(10, 2);
  v_rate_type text;
  v_order public.orders%ROWTYPE;
  v_token text;
  v_token_hash text;
  v_costume_ids uuid[];
  v_group_map jsonb := '{}'::jsonb;
  v_new_group_id uuid;
  v_resolved_group_id uuid;
  v_init_status public.order_status := COALESCE(p_initial_status, 'booked');
  v_is_delivered boolean;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  IF v_init_status NOT IN ('booked', 'delivered') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Initial order status must be booked or delivered' USING ERRCODE = '22023';
  END IF;

  v_is_delivered := (v_init_status = 'delivered');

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

  -- 1. Validate aggregate availability per costume across all lines/groups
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

    SELECT * INTO v_costume FROM public.costumes WHERE id = v_item.costume_id AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'COSTUME_NOT_FOUND: Costume % does not exist or is inactive', v_item.costume_id USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(SUM(oi.quantity), 0)::integer INTO v_overlapping
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.costume_id = v_item.costume_id
      AND o.status IN ('booked', 'packed', 'delivered', 'returned')
      AND (o.status <> 'returned' OR oi.rate_type = 'rental')
      AND daterange(
            o.pickup_date,
            CASE WHEN o.status IN ('delivered', 'returned') THEN GREATEST(o.return_date, CURRENT_DATE) ELSE o.return_date END,
            '[]'
          ) && daterange(p_pickup_date, p_return_date, '[]');

    v_available := GREATEST(
      0,
      v_costume.total_quantity - v_costume.damaged_quantity - v_costume.lost_quantity - v_overlapping
      - CASE WHEN p_pickup_date <= CURRENT_DATE THEN v_costume.cleaning_quantity ELSE 0 END
    );

    IF v_available < v_item.req_qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: % (%) has only % available for % to % (requested %)',
        v_costume.name, COALESCE(v_costume.size_label, v_costume.size::text), v_available, p_pickup_date, p_return_date, v_item.req_qty
        USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  -- 2. Compute line totals (Rental vs Purchase; School => ₹0 deposit)
  FOR v_line IN
    SELECT
      (elem->>'costume_id')::uuid AS costume_id,
      (elem->>'quantity')::integer AS qty,
      COALESCE(NULLIF(elem->>'rate_type', ''), 'rental') AS rate_type,
      NULLIF(elem->>'unit_rate', '')::numeric(10, 2) AS custom_rate
    FROM jsonb_array_elements(p_items) elem
  LOOP
    IF v_line.qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QTY: Quantity must be greater than zero' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_costume FROM public.costumes WHERE id = v_line.costume_id;
    v_rate_type := CASE WHEN v_line.rate_type = 'purchase' THEN 'purchase' ELSE 'rental' END;

    IF v_line.custom_rate IS NOT NULL AND v_line.custom_rate >= 0 THEN
      v_unit_rate := v_line.custom_rate;
    ELSIF v_rate_type = 'purchase' THEN
      v_unit_rate := CASE WHEN v_costume.purchase_amount > 0 THEN v_costume.purchase_amount ELSE v_costume.rent_amount END;
    ELSE
      v_unit_rate := v_costume.rent_amount;
    END IF;

    IF p_customer_type = 'school' OR v_rate_type = 'purchase' THEN
      v_unit_deposit := 0;
    ELSE
      v_unit_deposit := v_costume.deposit_amount;
    END IF;

    v_subtotal_rent := v_subtotal_rent + (v_unit_rate * v_line.qty);
    v_deposit_required := v_deposit_required + (v_unit_deposit * v_line.qty);
  END LOOP;

  IF p_customer_type = 'school' THEN
    v_deposit_required := 0;
  ELSIF p_deposit_override IS NOT NULL AND p_deposit_override >= 0 THEN
    v_deposit_required := p_deposit_override;
  END IF;

  v_total_rent := GREATEST(0, v_subtotal_rent - COALESCE(p_discount_amount, 0));

  -- 3. Insert Order
  INSERT INTO public.orders (
    customer_type, customer_name, organization_name, customer_phone, customer_address,
    student_names, internal_notes, event_name, event_date, pickup_date, return_date,
    fulfillment_method, status, subtotal_rent, discount_amount, total_rent,
    deposit_required, advance_paid, deposit_paid,
    packed_at, delivered_at, created_by, updated_by
  ) VALUES (
    p_customer_type, trim(p_customer_name), NULLIF(trim(COALESCE(p_organization_name, '')), ''),
    trim(p_customer_phone), NULLIF(trim(COALESCE(p_customer_address, '')), ''),
    NULLIF(trim(COALESCE(p_student_names, '')), ''), NULLIF(trim(COALESCE(p_internal_notes, '')), ''),
    NULLIF(trim(COALESCE(p_event_name, '')), ''), p_event_date, p_pickup_date, p_return_date,
    COALESCE(p_fulfillment_method, 'pickup'), v_init_status, v_subtotal_rent, COALESCE(p_discount_amount, 0),
    v_total_rent, v_deposit_required, COALESCE(p_advance_paid, 0), COALESCE(p_deposit_paid, 0),
    CASE WHEN v_is_delivered THEN now() ELSE NULL END,
    CASE WHEN v_is_delivered THEN now() ELSE NULL END,
    v_user_id, v_user_id
  ) RETURNING * INTO v_order;

  -- 4. Insert optional Teacher / Dance Groups
  IF p_groups IS NOT NULL AND jsonb_typeof(p_groups) = 'array' THEN
    FOR v_grp IN
      SELECT
        COALESCE(NULLIF(trim(elem->>'temp_key'), ''), ordinality::text) AS temp_key,
        trim(COALESCE(elem->>'group_name', '')) AS group_name,
        NULLIF(trim(COALESCE(elem->>'teacher_name', '')), '') AS teacher_name,
        NULLIF(trim(COALESCE(elem->>'notes', '')), '') AS notes,
        ordinality::integer AS sort_order
      FROM jsonb_array_elements(p_groups) WITH ORDINALITY AS t(elem, ordinality)
    LOOP
      IF char_length(v_grp.group_name) >= 1 THEN
        INSERT INTO public.order_groups (
          order_id, group_name, teacher_name, notes, status, sort_order
        ) VALUES (
          v_order.id, v_grp.group_name, v_grp.teacher_name, v_grp.notes, v_init_status, v_grp.sort_order
        )
        RETURNING id INTO v_new_group_id;

        v_group_map := v_group_map || jsonb_build_object(v_grp.temp_key, v_new_group_id::text);
      END IF;
    END LOOP;
  END IF;

  -- 5. Insert Order Items preserving groups, size_label, rate_type & packed state
  FOR v_line IN
    SELECT
      (elem->>'costume_id')::uuid AS costume_id,
      (elem->>'quantity')::integer AS qty,
      COALESCE(NULLIF(elem->>'rate_type', ''), 'rental') AS rate_type,
      NULLIF(elem->>'unit_rate', '')::numeric(10, 2) AS custom_rate,
      NULLIF(trim(COALESCE(elem->>'group_key', '')), '') AS group_key
    FROM jsonb_array_elements(p_items) elem
  LOOP
    SELECT * INTO v_costume FROM public.costumes WHERE id = v_line.costume_id;
    v_rate_type := CASE WHEN v_line.rate_type = 'purchase' THEN 'purchase' ELSE 'rental' END;

    IF v_line.custom_rate IS NOT NULL AND v_line.custom_rate >= 0 THEN
      v_unit_rate := v_line.custom_rate;
    ELSIF v_rate_type = 'purchase' THEN
      v_unit_rate := CASE WHEN v_costume.purchase_amount > 0 THEN v_costume.purchase_amount ELSE v_costume.rent_amount END;
    ELSE
      v_unit_rate := v_costume.rent_amount;
    END IF;

    IF p_customer_type = 'school' OR v_rate_type = 'purchase' THEN
      v_unit_deposit := 0;
    ELSE
      v_unit_deposit := v_costume.deposit_amount;
    END IF;

    v_resolved_group_id := NULL;
    IF v_line.group_key IS NOT NULL AND v_group_map ? v_line.group_key THEN
      v_resolved_group_id := (v_group_map->>v_line.group_key)::uuid;
    END IF;

    INSERT INTO public.order_items (
      order_id, group_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot,
      size_label, quantity, rate_type, unit_rent, unit_deposit, is_packed, packed_at, item_status
    ) VALUES (
      v_order.id, v_resolved_group_id, v_costume.id, v_costume.name, v_costume.category, v_costume.size,
      COALESCE(v_costume.size_label, v_costume.size::text),
      v_line.qty, v_rate_type, v_unit_rate, v_unit_deposit,
      v_is_delivered,
      CASE WHEN v_is_delivered THEN now() ELSE NULL END,
      v_init_status
    );
  END LOOP;

  -- 6. Status History
  IF v_is_delivered THEN
    INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
    VALUES (v_order.id, NULL, 'booked', 'Order created at counter', v_user_id);

    INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
    VALUES (v_order.id, 'booked', 'delivered', 'Delivered immediately upon booking', v_user_id);
  ELSE
    INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
    VALUES (v_order.id, NULL, 'booked', 'Order booked', v_user_id);
  END IF;

  -- 7. Initial Payment Ledger
  IF COALESCE(p_advance_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'advance', p_advance_paid, COALESCE(p_payment_method, 'cash'), 'Booking amount', v_user_id);
  END IF;

  IF COALESCE(p_deposit_paid, 0) > 0 THEN
    INSERT INTO public.order_payments (order_id, payment_type, amount, method, reference_note, recorded_by)
    VALUES (v_order.id, 'deposit', p_deposit_paid, COALESCE(p_payment_method, 'cash'), 'Security deposit at booking', v_user_id);
  END IF;

  -- 8. Generate 256-bit Public Tracking Link
  v_token := public.generate_tracking_token();
  v_token_hash := public.hash_token(v_token);

  INSERT INTO public.tracking_links (order_id, token, token_hash, is_active, created_by)
  VALUES (v_order.id, v_token, v_token_hash, true, v_user_id);

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'tracking_token', v_token,
    'status', v_order.status
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC: Concurrency-Safe Edit Order Atomic (Dates, Qty, Dresses, Groups, Rates)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_order_atomic(
  p_order_id uuid,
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
  p_items jsonb,
  p_groups jsonb DEFAULT '[]'::jsonb,
  p_deposit_override numeric(10, 2) DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_costume_ids uuid[];
  v_item record;
  v_line record;
  v_grp record;
  v_costume public.costumes%ROWTYPE;
  v_existing_item public.order_items%ROWTYPE;
  v_overlapping integer;
  v_available integer;
  v_subtotal_rent numeric(10, 2) := 0;
  v_deposit_required numeric(10, 2) := 0;
  v_total_rent numeric(10, 2) := 0;
  v_unit_rate numeric(10, 2);
  v_unit_deposit numeric(10, 2);
  v_rate_type text;
  v_group_map jsonb := '{}'::jsonb;
  v_kept_group_ids uuid[] := ARRAY[]::uuid[];
  v_kept_item_ids uuid[] := ARRAY[]::uuid[];
  v_removed_item_ids uuid[];
  v_removed_group_ids uuid[];
  v_group_id uuid;
  v_resolved_group_id uuid;
  v_item_id uuid;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status IN ('returned', 'cleaned', 'closed', 'cancelled') THEN
    RAISE EXCEPTION 'ORDER_LOCKED: Cannot edit an order after it has been %', v_order.status
      USING ERRCODE = '22023';
  END IF;

  IF p_return_date < p_pickup_date THEN
    RAISE EXCEPTION 'INVALID_DATES: Return date must be on or after pickup date' USING ERRCODE = '22023';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_ITEMS: At least one costume item is required' USING ERRCODE = '22023';
  END IF;

  SELECT array_agg(DISTINCT cid ORDER BY cid ASC)
  INTO v_costume_ids
  FROM (
    SELECT costume_id AS cid FROM public.order_items WHERE order_id = p_order_id
    UNION
    SELECT (elem->>'costume_id')::uuid AS cid FROM jsonb_array_elements(p_items) elem
  ) u;

  PERFORM 1 FROM public.costumes WHERE id = ANY(v_costume_ids) ORDER BY id ASC FOR UPDATE;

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

    SELECT * INTO v_costume FROM public.costumes WHERE id = v_item.costume_id AND is_active = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'COSTUME_NOT_FOUND: Costume % does not exist or is inactive', v_item.costume_id USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(SUM(oi.quantity), 0)::integer INTO v_overlapping
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.costume_id = v_item.costume_id
      AND o.id <> p_order_id
      AND o.status IN ('booked', 'packed', 'delivered', 'returned')
      AND (o.status <> 'returned' OR oi.rate_type = 'rental')
      AND daterange(
            o.pickup_date,
            CASE WHEN o.status IN ('delivered', 'returned') THEN GREATEST(o.return_date, CURRENT_DATE) ELSE o.return_date END,
            '[]'
          ) && daterange(p_pickup_date, p_return_date, '[]');

    v_available := GREATEST(
      0,
      v_costume.total_quantity - v_costume.damaged_quantity - v_costume.lost_quantity - v_overlapping
      - CASE WHEN p_pickup_date <= CURRENT_DATE THEN v_costume.cleaning_quantity ELSE 0 END
    );

    IF v_available < v_item.req_qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: % (%) has only % available for % to % (requested %)',
        v_costume.name, COALESCE(v_costume.size_label, v_costume.size::text), v_available, p_pickup_date, p_return_date, v_item.req_qty
        USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  IF p_groups IS NOT NULL AND jsonb_typeof(p_groups) = 'array' THEN
    FOR v_grp IN
      SELECT
        NULLIF(trim(COALESCE(elem->>'id', '')), '')::uuid AS existing_id,
        COALESCE(NULLIF(trim(elem->>'temp_key'), ''), ordinality::text) AS temp_key,
        trim(COALESCE(elem->>'group_name', '')) AS group_name,
        NULLIF(trim(COALESCE(elem->>'teacher_name', '')), '') AS teacher_name,
        NULLIF(trim(COALESCE(elem->>'notes', '')), '') AS notes,
        ordinality::integer AS sort_order
      FROM jsonb_array_elements(p_groups) WITH ORDINALITY AS t(elem, ordinality)
    LOOP
      IF char_length(v_grp.group_name) >= 1 THEN
        IF v_grp.existing_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.order_groups WHERE id = v_grp.existing_id AND order_id = p_order_id
        ) THEN
          UPDATE public.order_groups
          SET
            group_name = v_grp.group_name,
            teacher_name = v_grp.teacher_name,
            notes = v_grp.notes,
            sort_order = v_grp.sort_order
          WHERE id = v_grp.existing_id AND order_id = p_order_id
          RETURNING id INTO v_group_id;
        ELSE
          INSERT INTO public.order_groups (
            order_id, group_name, teacher_name, notes, status, sort_order
          ) VALUES (
            p_order_id, v_grp.group_name, v_grp.teacher_name, v_grp.notes, v_order.status, v_grp.sort_order
          )
          RETURNING id INTO v_group_id;
        END IF;

        v_kept_group_ids := array_append(v_kept_group_ids, v_group_id);
        v_group_map := v_group_map || jsonb_build_object(v_grp.temp_key, v_group_id::text);
        v_group_map := v_group_map || jsonb_build_object(v_group_id::text, v_group_id::text);
      END IF;
    END LOOP;
  END IF;

  FOR v_line IN
    SELECT
      NULLIF(trim(COALESCE(elem->>'id', '')), '')::uuid AS existing_id,
      (elem->>'costume_id')::uuid AS costume_id,
      (elem->>'quantity')::integer AS qty,
      COALESCE(NULLIF(elem->>'rate_type', ''), 'rental') AS rate_type,
      NULLIF(elem->>'unit_rate', '')::numeric(10, 2) AS custom_rate,
      NULLIF(trim(COALESCE(elem->>'group_key', '')), '') AS group_key
    FROM jsonb_array_elements(p_items) elem
  LOOP
    SELECT * INTO v_costume FROM public.costumes WHERE id = v_line.costume_id;
    v_rate_type := CASE WHEN v_line.rate_type = 'purchase' THEN 'purchase' ELSE 'rental' END;

    IF v_line.custom_rate IS NOT NULL AND v_line.custom_rate >= 0 THEN
      v_unit_rate := v_line.custom_rate;
    ELSIF v_rate_type = 'purchase' THEN
      v_unit_rate := CASE WHEN v_costume.purchase_amount > 0 THEN v_costume.purchase_amount ELSE v_costume.rent_amount END;
    ELSE
      v_unit_rate := v_costume.rent_amount;
    END IF;

    IF v_order.customer_type = 'school' OR v_rate_type = 'purchase' THEN
      v_unit_deposit := 0;
    ELSE
      v_unit_deposit := v_costume.deposit_amount;
    END IF;

    v_resolved_group_id := NULL;
    IF v_line.group_key IS NOT NULL AND v_group_map ? v_line.group_key THEN
      v_resolved_group_id := (v_group_map->>v_line.group_key)::uuid;
    END IF;

    v_subtotal_rent := v_subtotal_rent + (v_unit_rate * v_line.qty);
    v_deposit_required := v_deposit_required + (v_unit_deposit * v_line.qty);

    v_existing_item := NULL;
    IF v_line.existing_id IS NOT NULL THEN
      SELECT * INTO v_existing_item
      FROM public.order_items
      WHERE id = v_line.existing_id AND order_id = p_order_id;
    END IF;

    IF v_existing_item.id IS NOT NULL THEN
      UPDATE public.order_items
      SET
        group_id = v_resolved_group_id,
        costume_id = v_costume.id,
        costume_name_snapshot = v_costume.name,
        category_snapshot = v_costume.category,
        size_snapshot = v_costume.size,
        size_label = COALESCE(v_costume.size_label, v_costume.size::text),
        quantity = v_line.qty,
        rate_type = v_rate_type,
        unit_rent = v_unit_rate,
        unit_deposit = v_unit_deposit
      WHERE id = v_existing_item.id
      RETURNING id INTO v_item_id;
    ELSE
      INSERT INTO public.order_items (
        order_id, group_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot,
        size_label, quantity, rate_type, unit_rent, unit_deposit, is_packed, packed_at, item_status
      ) VALUES (
        p_order_id, v_resolved_group_id, v_costume.id, v_costume.name, v_costume.category, v_costume.size,
        COALESCE(v_costume.size_label, v_costume.size::text),
        v_line.qty, v_rate_type, v_unit_rate, v_unit_deposit,
        (v_order.status = 'delivered'),
        CASE WHEN v_order.status = 'delivered' THEN now() ELSE NULL END,
        CASE WHEN v_order.status = 'delivered' THEN 'delivered'::public.order_status ELSE 'booked'::public.order_status END
      )
      RETURNING id INTO v_item_id;
    END IF;

    v_kept_item_ids := array_append(v_kept_item_ids, v_item_id);
  END LOOP;

  -- Mark removed items cancelled immediately so availability releases atomically, then return IDs for cleanup
  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
  INTO v_removed_item_ids
  FROM public.order_items
  WHERE order_id = p_order_id
    AND NOT (id = ANY(v_kept_item_ids));

  UPDATE public.order_items
  SET item_status = 'cancelled', group_id = NULL
  WHERE order_id = p_order_id
    AND id = ANY(v_removed_item_ids);

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
  INTO v_removed_group_ids
  FROM public.order_groups
  WHERE order_id = p_order_id
    AND NOT (id = ANY(v_kept_group_ids));

  UPDATE public.order_groups
  SET status = 'cancelled'
  WHERE order_id = p_order_id
    AND id = ANY(v_removed_group_ids);

  IF v_order.customer_type = 'school' THEN
    v_deposit_required := 0;
  ELSIF p_deposit_override IS NOT NULL AND p_deposit_override >= 0 THEN
    v_deposit_required := p_deposit_override;
  END IF;

  v_total_rent := GREATEST(0, v_subtotal_rent - COALESCE(p_discount_amount, 0));

  UPDATE public.orders
  SET
    customer_name = trim(p_customer_name),
    organization_name = CASE
      WHEN customer_type = 'school' THEN NULLIF(trim(COALESCE(p_organization_name, '')), '')
      ELSE NULL
    END,
    customer_phone = trim(p_customer_phone),
    customer_address = NULLIF(trim(COALESCE(p_customer_address, '')), ''),
    student_names = NULLIF(trim(COALESCE(p_student_names, '')), ''),
    internal_notes = NULLIF(trim(COALESCE(p_internal_notes, '')), ''),
    event_name = NULLIF(trim(COALESCE(p_event_name, '')), ''),
    event_date = p_event_date,
    pickup_date = p_pickup_date,
    return_date = p_return_date,
    fulfillment_method = COALESCE(p_fulfillment_method, fulfillment_method),
    subtotal_rent = v_subtotal_rent,
    discount_amount = COALESCE(p_discount_amount, 0),
    total_rent = v_total_rent,
    deposit_required = v_deposit_required,
    updated_by = v_user_id
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'total_rent', v_total_rent,
    'deposit_required', v_deposit_required,
    'removed_item_ids', to_jsonb(v_removed_item_ids),
    'removed_group_ids', to_jsonb(v_removed_group_ids)
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC: Per-Dress Packed / Individual Item Status Toggle (+ Group Sync)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toggle_order_item_status(
  p_order_id uuid,
  p_item_id uuid,
  p_is_packed boolean DEFAULT NULL,
  p_item_status public.order_status DEFAULT NULL,
  p_group_id uuid DEFAULT NULL,
  p_update_group boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_item public.order_items%ROWTYPE;
  v_next_packed boolean;
  v_next_status public.order_status;
  v_target_group_id uuid;
  v_group_all_packed boolean;
  v_group_all_delivered boolean;
  v_group_all_returned boolean;
  v_group_all_cleaned boolean;
  v_group_total integer;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.order_items
  WHERE id = p_item_id AND order_id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  v_next_status := COALESCE(p_item_status, v_item.item_status);
  v_next_packed := COALESCE(p_is_packed, v_item.is_packed);

  IF p_is_packed IS NOT NULL AND p_item_status IS NULL THEN
    IF p_is_packed = true AND v_item.item_status = 'booked' THEN
      v_next_status := 'packed';
    ELSIF p_is_packed = false AND v_item.item_status = 'packed' THEN
      v_next_status := 'booked';
    END IF;
  ELSIF p_item_status IS NOT NULL AND p_is_packed IS NULL THEN
    v_next_packed := (p_item_status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed'));
  END IF;

  v_target_group_id := CASE WHEN p_update_group THEN p_group_id ELSE v_item.group_id END;

  UPDATE public.order_items
  SET
    is_packed = v_next_packed,
    packed_at = CASE WHEN v_next_packed THEN COALESCE(packed_at, now()) ELSE NULL END,
    item_status = v_next_status,
    group_id = v_target_group_id
  WHERE id = v_item.id;

  IF v_target_group_id IS NOT NULL THEN
    SELECT
      COUNT(*),
      BOOL_AND(is_packed),
      BOOL_AND(item_status IN ('delivered', 'returned', 'cleaned', 'closed')),
      BOOL_AND(item_status IN ('returned', 'cleaned', 'closed')),
      BOOL_AND(item_status IN ('cleaned', 'closed'))
    INTO v_group_total, v_group_all_packed, v_group_all_delivered, v_group_all_returned, v_group_all_cleaned
    FROM public.order_items
    WHERE group_id = v_target_group_id;

    IF v_group_total > 0 THEN
      UPDATE public.order_groups
      SET status = CASE
        WHEN v_group_all_cleaned THEN 'cleaned'::public.order_status
        WHEN v_group_all_returned THEN 'returned'::public.order_status
        WHEN v_group_all_delivered THEN 'delivered'::public.order_status
        WHEN v_group_all_packed THEN 'packed'::public.order_status
        ELSE 'booked'::public.order_status
      END
      WHERE id = v_target_group_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'item_id', v_item.id,
    'is_packed', v_next_packed,
    'item_status', v_next_status,
    'group_id', v_target_group_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC: Update Order Group Status (Cascades to all dresses in that group)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_order_group_status(
  p_order_id uuid,
  p_group_id uuid,
  p_status public.order_status
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_grp public.order_groups%ROWTYPE;
  v_is_packed boolean;
BEGIN
  IF NOT private.is_staff_or_owner() THEN
    RAISE EXCEPTION 'FORBIDDEN: Staff or Owner authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_grp
  FROM public.order_groups
  WHERE id = p_group_id AND order_id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GROUP_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  v_is_packed := (p_status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed'));

  UPDATE public.order_groups
  SET status = p_status
  WHERE id = p_group_id;

  UPDATE public.order_items
  SET
    item_status = p_status,
    is_packed = v_is_packed,
    packed_at = CASE WHEN v_is_packed THEN COALESCE(packed_at, now()) ELSE NULL END
  WHERE group_id = p_group_id AND order_id = p_order_id;

  RETURN jsonb_build_object('group_id', p_group_id, 'status', p_status);
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Update transition_order_status (Same signature => CREATE OR REPLACE)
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
    (v_order.status = 'booked' AND p_to_status IN ('packed', 'delivered', 'cancelled')) OR
    (v_order.status = 'packed' AND p_to_status IN ('delivered', 'cancelled')) OR
    (v_order.status = 'delivered' AND p_to_status IN ('returned', 'closed')) OR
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
      IF FOUND AND v_oi.rate_type = 'rental' THEN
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

  IF p_to_status = 'closed' THEN
    FOR v_oi IN
      SELECT * FROM public.order_items
      WHERE order_id = p_order_id AND rate_type = 'purchase' AND stock_deducted = false
    LOOP
      UPDATE public.costumes
      SET total_quantity = GREATEST(cleaning_quantity + damaged_quantity + lost_quantity, total_quantity - v_oi.quantity)
      WHERE id = v_oi.costume_id;

      UPDATE public.order_items SET stock_deducted = true WHERE id = v_oi.id;

      INSERT INTO public.stock_movements (costume_id, order_id, movement_type, quantity_delta, note, created_by)
      VALUES (v_oi.costume_id, p_order_id, 'audit_adjustment', -v_oi.quantity, 'Purchased outright (sold)', v_user_id);
    END LOOP;
  END IF;

  UPDATE public.orders
  SET
    status = p_to_status,
    packed_at = CASE WHEN p_to_status IN ('packed', 'delivered') THEN COALESCE(packed_at, now()) ELSE packed_at END,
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

  UPDATE public.order_groups
  SET status = p_to_status
  WHERE order_id = p_order_id;

  UPDATE public.order_items
  SET
    item_status = p_to_status,
    is_packed = CASE
      WHEN p_to_status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed') THEN true
      ELSE is_packed
    END,
    packed_at = CASE
      WHEN p_to_status IN ('packed', 'delivered', 'returned', 'cleaned', 'closed') THEN COALESCE(packed_at, now())
      ELSE packed_at
    END
  WHERE order_id = p_order_id;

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

-- ----------------------------------------------------------------------------
-- 9. Update Public Tracking RPC (Group progress, Packed status, Zero PII/Financials)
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
  v_items jsonb;
  v_groups jsonb;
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

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'group_name', g.group_name,
    'status', g.status
  ) ORDER BY g.sort_order ASC, g.created_at ASC), '[]'::jsonb)
  INTO v_groups
  FROM public.order_groups g
  WHERE g.order_id = v_order.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'name', oi.costume_name_snapshot,
    'category', oi.category_snapshot,
    'size', COALESCE(NULLIF(trim(COALESCE(oi.size_label, '')), ''), oi.size_snapshot::text),
    'quantity', oi.quantity,
    'rate_type', oi.rate_type,
    'is_packed', oi.is_packed,
    'item_status', oi.item_status,
    'group_id', oi.group_id,
    'group_name', g.group_name
  ) ORDER BY COALESCE(g.sort_order, 9999) ASC, oi.created_at ASC), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  LEFT JOIN public.order_groups g ON g.id = oi.group_id
  WHERE oi.order_id = v_order.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'status', h.to_status,
    'at', h.created_at
  ) ORDER BY h.created_at ASC), '[]'::jsonb)
  INTO v_timeline
  FROM public.order_status_history h
  WHERE h.order_id = v_order.id;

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
    'groups', v_groups,
    'items', v_items,
    'timeline', v_timeline,
    'expires_at', v_link.expires_at,
    'shop_name', COALESCE(v_shop.shop_name, 'Om Sai Fancy Dress'),
    'shop_phone', v_shop.public_phone,
    'shop_whatsapp', v_shop.whatsapp_number
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Explicit Least-Privilege Grants
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.create_order_atomic_v2(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb, public.order_status, jsonb, numeric
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_atomic_v2(
  public.customer_type, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, numeric, numeric,
  public.payment_method, jsonb, public.order_status, jsonb, numeric
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_order_atomic(
  uuid, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, jsonb, jsonb, numeric
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_atomic(
  uuid, text, text, text, text, text, text, text,
  date, date, date, public.fulfillment_method, numeric, jsonb, jsonb, numeric
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.toggle_order_item_status(
  uuid, uuid, boolean, public.order_status, uuid, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_order_item_status(
  uuid, uuid, boolean, public.order_status, uuid, boolean
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.update_order_group_status(
  uuid, uuid, public.order_status
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_group_status(
  uuid, uuid, public.order_status
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_order_status(
  uuid, public.order_status, text, numeric, numeric, numeric, public.payment_method, jsonb
) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_public_tracking_by_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_by_token(text) TO service_role;
