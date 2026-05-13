
-- 1. Extend stripe_webhook_events with diagnostics
ALTER TABLE public.stripe_webhook_events
  ADD COLUMN IF NOT EXISTS signature_verified boolean,
  ADD COLUMN IF NOT EXISTS company_id_resolved uuid,
  ADD COLUMN IF NOT EXISTS db_update_ok boolean,
  ADD COLUMN IF NOT EXISTS error_stack text,
  ADD COLUMN IF NOT EXISTS event_created_at timestamptz,
  ADD COLUMN IF NOT EXISTS livemode boolean;

CREATE INDEX IF NOT EXISTS idx_swe_type_received ON public.stripe_webhook_events (type, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_swe_status_received ON public.stripe_webhook_events (status, received_at DESC);

-- 2. Snapshot table
CREATE TABLE IF NOT EXISTS public.company_stripe_snapshot (
  company_id uuid PRIMARY KEY,
  last_seen_subscription_id text,
  last_seen_status text,
  last_seen_customer_id text,
  snapshot_at timestamptz NOT NULL DEFAULT now(),
  sync_ok boolean NOT NULL DEFAULT true
);

ALTER TABLE public.company_stripe_snapshot ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage stripe snapshot"
ON public.company_stripe_snapshot
FOR ALL
USING (has_role(auth.uid(), 'platform_admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

-- 3. Transactional apply with advisory lock
CREATE OR REPLACE FUNCTION public.apply_stripe_subscription(_company_id uuid, _patch jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- per-company advisory lock during this transaction
  PERFORM pg_advisory_xact_lock(hashtext('stripe:' || _company_id::text));

  UPDATE public.companies SET
    status                  = COALESCE((_patch->>'status')::entity_status, status),
    subscription_status     = COALESCE(_patch->>'subscription_status', subscription_status),
    stripe_subscription_id  = CASE WHEN _patch ? 'stripe_subscription_id' THEN NULLIF(_patch->>'stripe_subscription_id','') ELSE stripe_subscription_id END,
    stripe_customer_id      = COALESCE(NULLIF(_patch->>'stripe_customer_id',''), stripe_customer_id),
    cancel_at_period_end    = COALESCE((_patch->>'cancel_at_period_end')::boolean, cancel_at_period_end),
    current_period_end      = CASE WHEN _patch ? 'current_period_end' THEN NULLIF(_patch->>'current_period_end','')::timestamptz ELSE current_period_end END,
    billing_plan_name       = CASE WHEN _patch ? 'billing_plan_name' THEN NULLIF(_patch->>'billing_plan_name','') ELSE billing_plan_name END,
    billing_vehicle_count   = CASE WHEN _patch ? 'billing_vehicle_count' THEN NULLIF(_patch->>'billing_vehicle_count','')::int ELSE billing_vehicle_count END,
    billing_price_per_unit  = CASE WHEN _patch ? 'billing_price_per_unit' THEN NULLIF(_patch->>'billing_price_per_unit','')::numeric ELSE billing_price_per_unit END,
    billing_mrr             = CASE WHEN _patch ? 'billing_mrr' THEN NULLIF(_patch->>'billing_mrr','')::numeric ELSE billing_mrr END,
    billing_cycle           = CASE WHEN _patch ? 'billing_cycle' THEN NULLIF(_patch->>'billing_cycle','') ELSE billing_cycle END,
    billing_activated_at    = CASE WHEN _patch ? 'billing_activated_at' THEN NULLIF(_patch->>'billing_activated_at','')::timestamptz ELSE billing_activated_at END,
    last_stripe_sync_at     = COALESCE(NULLIF(_patch->>'last_stripe_sync_at','')::timestamptz, now()),
    updated_at              = now()
  WHERE id = _company_id;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_stripe_subscription(uuid, jsonb) FROM public, anon, authenticated;

-- 4. Admin-only drift RPC
CREATE OR REPLACE FUNCTION public.get_stripe_drift()
RETURNS TABLE(
  company_id uuid,
  company_name text,
  status text,
  subscription_status text,
  stripe_subscription_id text,
  stripe_customer_id text,
  billing_mrr numeric,
  last_stripe_sync_at timestamptz,
  snapshot_at timestamptz,
  last_seen_status text,
  reason text
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.status::text,
    c.subscription_status,
    c.stripe_subscription_id,
    c.stripe_customer_id,
    c.billing_mrr,
    c.last_stripe_sync_at,
    s.snapshot_at,
    s.last_seen_status,
    CASE
      WHEN c.status = 'active' AND c.stripe_subscription_id IS NULL
        AND s.snapshot_at IS NOT NULL AND s.sync_ok
        THEN 'Active without Stripe subscription (verified)'
      WHEN c.billing_mrr IS NOT NULL AND c.stripe_subscription_id IS NULL
        AND s.snapshot_at IS NOT NULL AND s.sync_ok
        THEN 'MRR set without Stripe subscription'
      WHEN c.stripe_subscription_id IS NOT NULL
        AND s.last_seen_subscription_id IS NOT NULL
        AND s.last_seen_subscription_id <> c.stripe_subscription_id
        THEN 'Subscription ID mismatch with Stripe'
      WHEN c.subscription_status IS NOT NULL
        AND s.last_seen_status IS NOT NULL
        AND c.subscription_status <> s.last_seen_status
        THEN 'Status mismatch with Stripe'
      ELSE NULL
    END AS reason
  FROM companies c
  LEFT JOIN company_stripe_snapshot s ON s.company_id = c.id
  WHERE
    (c.status = 'active' AND c.stripe_subscription_id IS NULL
       AND s.snapshot_at IS NOT NULL AND s.sync_ok)
    OR (c.billing_mrr IS NOT NULL AND c.stripe_subscription_id IS NULL
       AND s.snapshot_at IS NOT NULL AND s.sync_ok)
    OR (c.stripe_subscription_id IS NOT NULL
       AND s.last_seen_subscription_id IS NOT NULL
       AND s.last_seen_subscription_id <> c.stripe_subscription_id)
    OR (c.subscription_status IS NOT NULL
       AND s.last_seen_status IS NOT NULL
       AND c.subscription_status <> s.last_seen_status)
  ORDER BY c.name;
END;
$$;
