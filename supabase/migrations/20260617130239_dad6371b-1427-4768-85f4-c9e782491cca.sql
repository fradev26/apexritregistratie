-- Manager self-resume of paused subscription
CREATE OR REPLACE FUNCTION public.resume_my_subscription(_company_id uuid)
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
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF NOT (
    (public.get_user_company_id(v_user) = _company_id AND public.has_role(v_user, 'company_manager'::app_role))
    OR public.has_role(v_user, 'platform_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status = 'paused'
  ORDER BY s.started_at DESC NULLS LAST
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
  VALUES (_company_id, v_user, 'self_resume', v_before, NULL, 'user_self_resume');

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.resume_my_subscription(uuid) TO authenticated;

-- Block cancellation while payment is past_due / failed
CREATE OR REPLACE FUNCTION public.cancel_my_subscription(_company_id uuid, _reason text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_count int;
  v_before jsonb;
  v_payment_status text;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF NOT (
    (public.get_user_company_id(v_user) = _company_id AND public.has_role(v_user, 'company_manager'::app_role))
    OR public.has_role(v_user, 'platform_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- Audit C-section: block cancel as long as there is an unpaid invoice.
  -- Platform admins can still force-cancel via admin_cancel_subscription.
  SELECT payment_status INTO v_payment_status
  FROM public.companies
  WHERE id = _company_id;

  IF v_payment_status IN ('past_due', 'failed')
     AND NOT public.has_role(v_user, 'platform_admin'::app_role) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unpaid_invoice');
  END IF;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status = 'active'
  LIMIT 1;

  UPDATE public.subscriptions
  SET status = 'cancelled',
      cancelled_at = now(),
      cancelled_reason = COALESCE(_reason, 'user_self_cancel')
  WHERE company_id = _company_id AND status = 'active';

  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_active_subscription');
  END IF;

  UPDATE public.companies
  SET subscription_source = 'none',
      plan_selected_at = NULL,
      selected_plan_id = NULL,
      manual_status = 'cancelled',
      updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (_company_id, v_user, 'cancel', v_before, NULL, COALESCE(_reason, 'user_self_cancel'));

  RETURN jsonb_build_object('ok', true);
END;
$$;