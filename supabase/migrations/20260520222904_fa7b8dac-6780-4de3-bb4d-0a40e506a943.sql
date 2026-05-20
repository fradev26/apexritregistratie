CREATE OR REPLACE FUNCTION public.admin_grant_manual_subscription(
  _company_id uuid,
  _user_id uuid,
  _plan_id uuid,
  _vehicle_count integer,
  _starts_at timestamp with time zone,
  _ends_at timestamp with time zone,
  _reason text,
  _replace_existing boolean DEFAULT false,
  _admin_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := COALESCE(_admin_id, auth.uid());
  v_before jsonb;
  v_action text := 'create';
  v_company RECORD;
  v_plan RECORD;
BEGIN
  IF v_admin IS NULL OR NOT has_role(v_admin, 'platform_admin'::app_role) THEN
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
$function$;