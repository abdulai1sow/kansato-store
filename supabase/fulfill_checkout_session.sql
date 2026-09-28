-- Run once in the Supabase SQL Editor after the store schema exists.
-- Called only by the Stripe webhook via the service role.
-- One transaction: mark the order paid and decrement stock.
-- A second delivery of the same session returns without touching stock.

CREATE OR REPLACE FUNCTION public.fulfill_checkout_session(
  p_user_id uuid,
  p_stripe_session_id text,
  p_total_amount integer,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_status public.order_status;
  v_owner uuid;
  v_item jsonb;
  v_product_id uuid;
  v_qty integer;
  v_unit_price integer;
  v_price_id text;
  v_updated integer;
  v_had_items boolean;
BEGIN
  IF p_user_id IS NULL
     OR p_stripe_session_id IS NULL
     OR length(p_stripe_session_id) = 0
     OR length(p_stripe_session_id) > 255
     OR p_total_amount IS NULL
     OR p_total_amount < 0
  THEN
    RAISE EXCEPTION 'invalid checkout payload';
  END IF;

  IF p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0
     OR jsonb_array_length(p_items) > 100
  THEN
    RAISE EXCEPTION 'invalid line items';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_stripe_session_id, 0));

  SELECT id, status, user_id
  INTO v_order_id, v_status, v_owner
  FROM public.orders
  WHERE stripe_session_id = p_stripe_session_id
  FOR UPDATE;

  IF v_order_id IS NOT NULL AND v_owner IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'order user mismatch';
  END IF;

  IF v_order_id IS NOT NULL AND v_status = 'paid' THEN
    RETURN jsonb_build_object('order_id', v_order_id, 'already_paid', true);
  END IF;

  IF v_order_id IS NOT NULL AND v_status <> 'pending' THEN
    RAISE EXCEPTION 'order is not pending';
  END IF;

  IF v_order_id IS NULL THEN
    INSERT INTO public.orders (user_id, status, total_amount, stripe_session_id)
    VALUES (p_user_id, 'pending', p_total_amount, p_stripe_session_id)
    RETURNING id INTO v_order_id;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.order_items WHERE order_id = v_order_id
  ) INTO v_had_items;

  IF NOT v_had_items THEN
    FOR v_item IN
      SELECT value FROM jsonb_array_elements(p_items)
    LOOP
      v_price_id := v_item->>'stripe_price_id';
      v_qty := (v_item->>'quantity')::integer;
      v_unit_price := (v_item->>'unit_price')::integer;

      IF v_price_id IS NULL
         OR v_price_id !~ '^price_[A-Za-z0-9]+$'
         OR v_qty IS NULL OR v_qty < 1 OR v_qty > 99
         OR v_unit_price IS NULL OR v_unit_price < 0
      THEN
        RAISE EXCEPTION 'invalid line item';
      END IF;

      SELECT id
      INTO v_product_id
      FROM public.products
      WHERE stripe_price_id = v_price_id
      FOR UPDATE;

      IF v_product_id IS NULL THEN
        RAISE EXCEPTION 'unknown stripe price %', v_price_id;
      END IF;

      UPDATE public.products
      SET stock = stock - v_qty
      WHERE id = v_product_id
        AND stock >= v_qty;

      GET DIAGNOSTICS v_updated = ROW_COUNT;
      IF v_updated <> 1 THEN
        RAISE EXCEPTION 'insufficient stock for %', v_price_id;
      END IF;

      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price)
      VALUES (v_order_id, v_product_id, v_qty, v_unit_price);
    END LOOP;
  ELSE
    FOR v_product_id, v_qty IN
      SELECT product_id, quantity
      FROM public.order_items
      WHERE order_id = v_order_id
    LOOP
      UPDATE public.products
      SET stock = stock - v_qty
      WHERE id = v_product_id
        AND stock >= v_qty;

      GET DIAGNOSTICS v_updated = ROW_COUNT;
      IF v_updated <> 1 THEN
        RAISE EXCEPTION 'insufficient stock';
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET status = 'paid',
      total_amount = p_total_amount
  WHERE id = v_order_id
    AND status = 'pending'
    AND user_id = p_user_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'failed to mark order paid';
  END IF;

  RETURN jsonb_build_object('order_id', v_order_id, 'already_paid', false);
END;
$$;

REVOKE ALL ON FUNCTION public.fulfill_checkout_session(uuid, text, integer, jsonb)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fulfill_checkout_session(uuid, text, integer, jsonb)
  TO service_role;
