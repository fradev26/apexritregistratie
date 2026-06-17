
-- 1. ENUM
CREATE TYPE public.company_lifecycle_state AS ENUM (
  'onboarding_free',
  'onboarding_in_progress',
  'api_not_configured',
  'api_validating',
  'api_configured',
  'active_paid_subscription',
  'paused',
  'cancelled'
);

-- 2. NEW COLUMNS ON companies
ALTER TABLE public.companies
  ADD COLUMN lifecycle_state public.company_lifecycle_state NOT NULL DEFAULT 'onboarding_free',
  ADD COLUMN api_health text NOT NULL DEFAULT 'unknown' CHECK (api_health IN ('unknown','ok','broken')),
  ADD COLUMN payment_status text CHECK (payment_status IN ('ok','past_due','failed')),
  ADD COLUMN billing_blocker_reason text,
  ADD COLUMN activation_attempted_at timestamptz;

-- 3. BACKFILL existing rows
UPDATE public.companies SET lifecycle_state = 'active_paid_subscription'
WHERE is_internal = true
   OR (manual_status = 'active' AND subscription_source = 'manual')
   OR (subscription_status IN ('active','trialing','past_due') AND stripe_subscription_id IS NOT NULL);

UPDATE public.companies SET lifecycle_state = 'cancelled'
WHERE lifecycle_state = 'onboarding_free'
  AND (manual_status = 'cancelled' OR subscription_status = 'canceled');

UPDATE public.companies SET lifecycle_state = 'paused'
WHERE lifecycle_state = 'onboarding_free' AND manual_status = 'paused';

UPDATE public.companies SET lifecycle_state = 'onboarding_in_progress'
WHERE lifecycle_state = 'onboarding_free'
  AND onboarding_step IS NOT NULL
  AND onboarding_step > 0
  AND onboarding_completed_at IS NULL;

UPDATE public.companies SET
  lifecycle_state = CASE
    WHEN EXISTS(SELECT 1 FROM company_api_credentials cac WHERE cac.company_id = companies.id AND cac.provider='chiron' AND cac.is_active=true)
      THEN 'api_configured'::company_lifecycle_state
    ELSE 'api_not_configured'::company_lifecycle_state
  END
WHERE lifecycle_state = 'onboarding_in_progress' AND onboarding_completed_at IS NOT NULL;

-- 4. SUBSCRIPTION ACTIVATIONS AUDIT TABLE
CREATE TABLE public.subscription_activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  activated_at timestamptz NOT NULL DEFAULT now(),
  plan_id uuid REFERENCES public.pricing_plans(id),
  plan_name text,
  vehicle_count int,
  billing_cycle text,
  amount_excl_vat numeric(10,2),
  invoice_id uuid REFERENCES public.manual_invoices(id) ON DELETE SET NULL,
  source text NOT NULL CHECK (source IN ('api_completion','admin_grant','manual_activation')),
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata jsonb DEFAULT '{}'::jsonb
);

CREATE INDEX idx_subscription_activations_company ON public.subscription_activations(company_id, activated_at DESC);

GRANT SELECT, INSERT ON public.subscription_activations TO authenticated;
GRANT ALL ON public.subscription_activations TO service_role;

ALTER TABLE public.subscription_activations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view activations"
  ON public.subscription_activations FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Managers view own activations"
  ON public.subscription_activations FOR SELECT TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()));

-- 5. ACTIVATE RPC — single source of truth
CREATE OR REPLACE FUNCTION public.activate_paid_subscription(
  _company_id uuid,
  _source text DEFAULT 'api_completion',
  _triggered_by uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company RECORD;
  v_plan RECORD;
  v_billing RECORD;
  v_amount_excl numeric(10,2);
  v_amount_incl numeric(10,2);
  v_period_end date;
  v_cycle text;
  v_vehicles int;
  v_invoice_id uuid;
  v_activation_id uuid;
  v_snapshot jsonb;
BEGIN
  -- Per-company advisory lock to prevent double activation
  PERFORM pg_advisory_xact_lock(hashtext('activate:' || _company_id::text));

  SELECT * INTO v_company FROM companies WHERE id = _company_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'company_not_found');
  END IF;

  -- Idempotency: already activated -> no-op
  IF v_company.lifecycle_state = 'active_paid_subscription' THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'already_active', 'idempotent', true);
  END IF;

  -- Cancelled accounts cannot auto-reactivate via API
  IF v_company.lifecycle_state IN ('cancelled') AND _source = 'api_completion' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'cancelled_account');
  END IF;

  -- Internal: state-only, no invoice
  IF COALESCE(v_company.is_internal, false) THEN
    UPDATE companies
    SET lifecycle_state = 'active_paid_subscription',
        billing_activated_at = COALESCE(billing_activated_at, now()),
        updated_at = now()
    WHERE id = _company_id;
    INSERT INTO subscription_activations (company_id, source, triggered_by, metadata)
    VALUES (_company_id, _source, _triggered_by, jsonb_build_object('internal', true));
    RETURN jsonb_build_object('ok', true, 'internal', true);
  END IF;

  -- Guard: exploitatievergunning
  IF v_company.exploitatievergunning_nummer IS NULL OR trim(v_company.exploitatievergunning_nummer) = '' THEN
    UPDATE companies SET billing_blocker_reason = 'missing_exploitatievergunning',
                        activation_attempted_at = now() WHERE id = _company_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'missing_exploitatievergunning');
  END IF;

  -- Resolve plan
  v_vehicles := COALESCE(v_company.manual_vehicle_count, v_company.billing_vehicle_count, v_company.estimated_vehicles, 1);
  v_cycle := COALESCE(v_company.billing_cycle, 'monthly');

  SELECT * INTO v_plan FROM pricing_plans
  WHERE id = COALESCE(v_company.manual_plan_id, v_company.selected_plan_id) AND is_active = true;
  IF NOT FOUND THEN
    UPDATE companies SET billing_blocker_reason = 'no_active_plan',
                        activation_attempted_at = now() WHERE id = _company_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'no_active_plan');
  END IF;

  -- Guard: billing details
  SELECT * INTO v_billing FROM v_company_billing WHERE company_id = _company_id;
  IF NOT FOUND OR v_billing.address_line1 IS NULL OR v_billing.city IS NULL OR v_billing.postal_code IS NULL THEN
    UPDATE companies SET billing_blocker_reason = 'missing_billing_details',
                        activation_attempted_at = now() WHERE id = _company_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'missing_billing_details');
  END IF;

  -- Compute amounts
  IF v_cycle = 'yearly' THEN
    v_amount_excl := round(v_plan.price_per_vehicle * v_vehicles * 12 * 0.90, 2);
    v_period_end := (current_date + interval '1 year' - interval '1 day')::date;
  ELSE
    v_amount_excl := round(v_plan.price_per_vehicle * v_vehicles, 2);
    v_period_end := (current_date + interval '1 month' - interval '1 day')::date;
  END IF;
  v_amount_incl := round(v_amount_excl * 1.21, 2);

  v_snapshot := jsonb_build_object(
    'company_name', v_billing.company_name,
    'vat_number', v_billing.vat_number,
    'address_line1', v_billing.address_line1,
    'address_line2', v_billing.address_line2,
    'postal_code', v_billing.postal_code,
    'city', v_billing.city,
    'country', v_billing.country,
    'billing_email', v_billing.billing_email,
    'contact_name', v_billing.contact_name,
    'peppol_id', v_billing.peppol_id
  );

  -- Create invoice
  INSERT INTO manual_invoices (
    company_id, plan_name, vehicle_count, billing_cycle,
    period_start, period_end, amount_excl_vat, vat_rate, amount_incl_vat,
    billing_snapshot, status
  ) VALUES (
    _company_id, v_plan.name, v_vehicles, v_cycle,
    current_date, v_period_end, v_amount_excl, 21.00, v_amount_incl,
    v_snapshot, 'to_send'
  ) RETURNING id INTO v_invoice_id;

  -- Update company
  UPDATE companies SET
    lifecycle_state = 'active_paid_subscription',
    billing_activated_at = COALESCE(billing_activated_at, now()),
    billing_plan_name = v_plan.name,
    billing_vehicle_count = v_vehicles,
    billing_cycle = v_cycle,
    billing_price_per_unit = v_plan.price_per_vehicle,
    billing_mrr = CASE WHEN v_cycle='yearly' THEN round(v_amount_excl/12,2) ELSE v_amount_excl END,
    current_period_end = v_period_end::timestamptz,
    payment_status = 'ok',
    billing_blocker_reason = NULL,
    api_health = 'ok',
    activation_attempted_at = now(),
    subscription_source = COALESCE(subscription_source, 'manual'),
    updated_at = now()
  WHERE id = _company_id;

  -- Log activation
  INSERT INTO subscription_activations (
    company_id, plan_id, plan_name, vehicle_count, billing_cycle,
    amount_excl_vat, invoice_id, source, triggered_by
  ) VALUES (
    _company_id, v_plan.id, v_plan.name, v_vehicles, v_cycle,
    v_amount_excl, v_invoice_id, _source, _triggered_by
  ) RETURNING id INTO v_activation_id;

  RETURN jsonb_build_object(
    'ok', true,
    'activation_id', v_activation_id,
    'invoice_id', v_invoice_id,
    'amount_excl_vat', v_amount_excl,
    'amount_incl_vat', v_amount_incl,
    'plan_name', v_plan.name,
    'vehicle_count', v_vehicles,
    'billing_cycle', v_cycle
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(uuid, text, uuid) TO authenticated, service_role;

-- 6. AUTO-ACTIVATION TRIGGER on production credentials becoming active
CREATE OR REPLACE FUNCTION public.trigger_auto_activate_on_production()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  -- Only act when production credentials become active and testfase is completed
  IF NEW.provider = 'chiron'
     AND NEW.environment = 'production'
     AND NEW.is_active = true
     AND NEW.test_phase_completed_at IS NOT NULL
     AND (TG_OP = 'INSERT'
          OR OLD.is_active IS DISTINCT FROM true
          OR OLD.environment IS DISTINCT FROM 'production'
          OR OLD.test_phase_completed_at IS DISTINCT FROM NEW.test_phase_completed_at)
  THEN
    v_result := public.activate_paid_subscription(NEW.company_id, 'api_completion', NULL);
    RAISE NOTICE 'auto-activate result for %: %', NEW.company_id, v_result;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_activate_on_production ON public.company_api_credentials;
CREATE TRIGGER trg_auto_activate_on_production
  AFTER INSERT OR UPDATE ON public.company_api_credentials
  FOR EACH ROW EXECUTE FUNCTION public.trigger_auto_activate_on_production();

-- 7. Update get_effective_subscription to also report lifecycle_state for the frontend
CREATE OR REPLACE FUNCTION public.get_lifecycle_state(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
BEGIN
  SELECT lifecycle_state, api_health, payment_status, billing_blocker_reason,
         billing_activated_at, is_internal
  INTO c
  FROM companies WHERE id = p_company_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('lifecycle_state', null);
  END IF;

  RETURN jsonb_build_object(
    'lifecycle_state', c.lifecycle_state,
    'api_health', c.api_health,
    'payment_status', c.payment_status,
    'billing_blocker_reason', c.billing_blocker_reason,
    'billing_activated_at', c.billing_activated_at,
    'is_internal', COALESCE(c.is_internal, false),
    'is_onboarding', c.lifecycle_state IN ('onboarding_free','onboarding_in_progress','api_not_configured','api_validating','api_configured'),
    'is_active', c.lifecycle_state = 'active_paid_subscription'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_lifecycle_state(uuid) TO authenticated;
