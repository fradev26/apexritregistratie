CREATE OR REPLACE FUNCTION public.cancel_my_subscription(_company_id uuid, _reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
    (get_user_company_id(v_user) = _company_id AND has_role(v_user, 'company_manager'::app_role))
    OR has_role(v_user, 'platform_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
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

GRANT EXECUTE ON FUNCTION public.cancel_my_subscription(uuid, text) TO authenticated;
