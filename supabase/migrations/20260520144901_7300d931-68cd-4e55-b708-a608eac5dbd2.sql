
-- 1. Manual subscription fields on companies
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS subscription_source text NOT NULL DEFAULT 'none' CHECK (subscription_source IN ('none','stripe','manual')),
  ADD COLUMN IF NOT EXISTS manual_plan_id uuid REFERENCES public.pricing_plans(id),
  ADD COLUMN IF NOT EXISTS manual_vehicle_count integer,
  ADD COLUMN IF NOT EXISTS manual_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS manual_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS manual_status text CHECK (manual_status IN ('active','expired','cancelled')),
  ADD COLUMN IF NOT EXISTS manual_granted_by uuid,
  ADD COLUMN IF NOT EXISTS manual_reason text;

-- 2. Audit table
CREATE TABLE IF NOT EXISTS public.manual_subscription_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  admin_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('create','update','cancel','expire')),
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.manual_subscription_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage manual sub audit" ON public.manual_subscription_audit;
CREATE POLICY "Admins manage manual sub audit"
  ON public.manual_subscription_audit
  FOR ALL
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_manual_sub_audit_company ON public.manual_subscription_audit(company_id, created_at DESC);

-- 3. Effective subscription resolver
CREATE OR REPLACE FUNCTION public.get_effective_subscription(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
  plan_name text;
BEGIN
  SELECT * INTO c FROM companies WHERE id = p_company_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('active', false); END IF;

  -- Internal companies = always active
  IF c.is_internal THEN
    RETURN jsonb_build_object('active', true, 'source', 'internal');
  END IF;

  -- Stripe takes priority when active
  IF c.stripe_subscription_id IS NOT NULL
     AND c.subscription_status IN ('active','trialing','past_due') THEN
    RETURN jsonb_build_object(
      'active', true,
      'source', 'stripe',
      'status', c.subscription_status,
      'plan_name', c.billing_plan_name,
      'vehicle_count', c.billing_vehicle_count,
      'current_period_end', c.current_period_end,
      'cancel_at_period_end', c.cancel_at_period_end
    );
  END IF;

  -- Manual
  IF c.subscription_source = 'manual'
     AND c.manual_status = 'active'
     AND (c.manual_starts_at IS NULL OR c.manual_starts_at <= now())
     AND (c.manual_ends_at IS NULL OR c.manual_ends_at > now()) THEN
    SELECT name INTO plan_name FROM pricing_plans WHERE id = c.manual_plan_id;
    RETURN jsonb_build_object(
      'active', true,
      'source', 'manual',
      'status', 'active',
      'plan_name', plan_name,
      'plan_id', c.manual_plan_id,
      'vehicle_count', c.manual_vehicle_count,
      'starts_at', c.manual_starts_at,
      'ends_at', c.manual_ends_at,
      'granted_by', c.manual_granted_by,
      'reason', c.manual_reason
    );
  END IF;

  RETURN jsonb_build_object('active', false, 'source', c.subscription_source);
END;
$$;

-- 4. Manager search RPC
CREATE OR REPLACE FUNCTION public.admin_search_managers(_query text)
RETURNS TABLE(
  user_id uuid,
  email text,
  display_name text,
  company_id uuid,
  company_name text,
  email_confirmed boolean
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    COALESCE(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', '')::text,
    ur.company_id,
    co.name,
    (u.email_confirmed_at IS NOT NULL)
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id AND ur.role = 'company_manager'
  LEFT JOIN public.companies co ON co.id = ur.company_id
  WHERE _query IS NULL OR _query = '' OR
        u.email ILIKE '%' || _query || '%' OR
        (u.raw_user_meta_data->>'name') ILIKE '%' || _query || '%' OR
        co.name ILIKE '%' || _query || '%'
  ORDER BY u.created_at DESC
  LIMIT 20;
END;
$$;

-- 5. Atomic grant RPC
CREATE OR REPLACE FUNCTION public.admin_grant_manual_subscription(
  _company_id uuid,
  _user_id uuid,
  _plan_id uuid,
  _vehicle_count integer,
  _starts_at timestamptz,
  _ends_at timestamptz,
  _reason text,
  _replace_existing boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_before jsonb;
  v_action text := 'create';
  v_company RECORD;
  v_plan RECORD;
BEGIN
  IF NOT has_role(v_admin, 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO v_company FROM companies WHERE id = _company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'company_not_found'; END IF;

  SELECT * INTO v_plan FROM pricing_plans WHERE id = _plan_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'plan_inactive'; END IF;

  IF v_company.stripe_subscription_id IS NOT NULL
     AND v_company.subscription_status IN ('active','trialing','past_due') THEN
    RAISE EXCEPTION 'stripe_active';
  END IF;

  IF v_company.subscription_source = 'manual'
     AND v_company.manual_status = 'active'
     AND NOT _replace_existing THEN
    RAISE EXCEPTION 'manual_active';
  END IF;

  IF v_company.subscription_source = 'manual' THEN
    v_action := 'update';
    v_before := to_jsonb(v_company);
  END IF;

  -- Ensure user role link
  INSERT INTO public.user_roles (user_id, company_id, role)
  VALUES (_user_id, _company_id, 'company_manager')
  ON CONFLICT (user_id, role) DO UPDATE SET company_id = EXCLUDED.company_id;

  UPDATE companies SET
    subscription_source = 'manual',
    manual_plan_id = _plan_id,
    manual_vehicle_count = _vehicle_count,
    manual_starts_at = COALESCE(_starts_at, now()),
    manual_ends_at = _ends_at,
    manual_status = 'active',
    manual_granted_by = v_admin,
    manual_reason = _reason,
    status = 'active',
    updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (
    _company_id, v_admin, v_action, v_before,
    jsonb_build_object(
      'plan_id', _plan_id, 'plan_name', v_plan.name,
      'vehicle_count', _vehicle_count,
      'starts_at', COALESCE(_starts_at, now()),
      'ends_at', _ends_at,
      'user_id', _user_id
    ),
    _reason
  );

  RETURN jsonb_build_object(
    'ok', true,
    'company_id', _company_id,
    'user_id', _user_id,
    'plan_name', v_plan.name,
    'vehicle_count', _vehicle_count,
    'starts_at', COALESCE(_starts_at, now()),
    'ends_at', _ends_at
  );
END;
$$;

-- 6. Cancel RPC
CREATE OR REPLACE FUNCTION public.admin_cancel_manual_subscription(_company_id uuid, _reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin uuid := auth.uid(); v_before jsonb; v_company RECORD;
BEGIN
  IF NOT has_role(v_admin, 'platform_admin'::app_role) THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO v_company FROM companies WHERE id = _company_id FOR UPDATE;
  IF NOT FOUND OR v_company.subscription_source <> 'manual' THEN RAISE EXCEPTION 'no_manual_sub'; END IF;
  v_before := to_jsonb(v_company);
  UPDATE companies SET manual_status = 'cancelled', subscription_source = 'none', updated_at = now() WHERE id = _company_id;
  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (_company_id, v_admin, 'cancel', v_before, NULL, _reason);
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 7. Expire cron-callable function
CREATE OR REPLACE FUNCTION public.expire_manual_subscriptions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count integer;
BEGIN
  WITH expired AS (
    UPDATE companies SET
      manual_status = 'expired',
      subscription_source = 'none',
      updated_at = now()
    WHERE subscription_source = 'manual'
      AND manual_status = 'active'
      AND manual_ends_at IS NOT NULL
      AND manual_ends_at <= now()
    RETURNING id
  )
  SELECT COUNT(*) INTO v_count FROM expired;
  RETURN v_count;
END;
$$;
