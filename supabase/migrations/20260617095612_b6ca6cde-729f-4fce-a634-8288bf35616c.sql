
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS resumed_at timestamptz;

-- Admin: cancel any company's manual subscription
CREATE OR REPLACE FUNCTION public.admin_cancel_subscription(_company_id uuid, _reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_count int;
  v_before jsonb;
BEGIN
  IF v_user IS NULL OR NOT has_role(v_user, 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status IN ('active','paused')
  ORDER BY s.started_at DESC NULLS LAST
  LIMIT 1;

  UPDATE public.subscriptions
  SET status = 'cancelled',
      cancelled_at = now(),
      cancelled_reason = COALESCE(_reason, 'admin_cancel')
  WHERE company_id = _company_id AND status IN ('active','paused');

  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.companies
  SET subscription_source = 'none',
      plan_selected_at = NULL,
      selected_plan_id = NULL,
      manual_status = 'cancelled',
      updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (_company_id, v_user, 'admin_cancel', v_before, NULL, COALESCE(_reason, 'admin_cancel'));

  RETURN jsonb_build_object('ok', true, 'updated', v_count);
END;
$$;

-- Admin: pause manual subscription
CREATE OR REPLACE FUNCTION public.admin_pause_subscription(_company_id uuid, _reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_count int;
  v_before jsonb;
BEGIN
  IF v_user IS NULL OR NOT has_role(v_user, 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status = 'active'
  LIMIT 1;

  UPDATE public.subscriptions
  SET status = 'paused',
      paused_at = now(),
      resumed_at = NULL
  WHERE company_id = _company_id AND status = 'active';

  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_active_subscription');
  END IF;

  UPDATE public.companies
  SET subscription_source = 'none',
      manual_status = 'paused',
      updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (_company_id, v_user, 'admin_pause', v_before, NULL, COALESCE(_reason, 'admin_pause'));

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Admin: resume previously paused subscription
CREATE OR REPLACE FUNCTION public.admin_resume_subscription(_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_count int;
  v_before jsonb;
BEGIN
  IF v_user IS NULL OR NOT has_role(v_user, 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status = 'paused'
  LIMIT 1;

  UPDATE public.subscriptions
  SET status = 'active',
      resumed_at = now()
  WHERE company_id = _company_id AND status = 'paused';

  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_paused_subscription');
  END IF;

  UPDATE public.companies
  SET subscription_source = 'manual',
      manual_status = 'active',
      updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (_company_id, v_user, 'admin_resume', v_before, NULL, 'admin_resume');

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_cancel_subscription(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_pause_subscription(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_resume_subscription(uuid) TO authenticated;
