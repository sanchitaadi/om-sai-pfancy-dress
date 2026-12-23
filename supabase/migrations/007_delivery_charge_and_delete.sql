-- ============================================================================
-- Om Sai Fancy Dress - Migration 007: School Delivery Charges & Safe Delete RLS
-- ============================================================================
-- 1. Adds editable delivery_charge column on public.orders
-- 2. Updates public.compute_order_balance to include delivery_charge
-- 3. Allows Staff to delete draft/booked/cancelled orders (Owner can delete any)
-- ============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0);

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
    v_charges := COALESCE(p_order.total_rent, 0)
               + COALESCE(p_order.delivery_charge, 0)
               + COALESCE(p_order.deposit_required, 0);
    RETURN QUERY SELECT
      v_collected,
      v_charges,
      GREATEST(0::numeric(10, 2), v_charges - v_collected),
      0::numeric(10, 2);
    RETURN;
  END IF;

  -- Post-return settlement: returned, cleaned, closed
  v_charges := COALESCE(p_order.total_rent, 0)
             + COALESCE(p_order.delivery_charge, 0)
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

-- Allow staff to delete booked or cancelled orders (Owner already has orders_delete_owner for all statuses)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'orders_delete_staff_draft'
  ) THEN
    CREATE POLICY orders_delete_staff_draft ON public.orders
      FOR DELETE TO authenticated
      USING (private.is_staff_or_owner() AND status IN ('booked', 'cancelled'));
  END IF;
END $$;
