CREATE OR REPLACE FUNCTION public.billing_gate_status(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.companies; deadline timestamptz;
BEGIN
  IF NOT (coalesce(auth.role(),'') = 'service_role' OR (auth.uid() IS NULL AND session_user IN ('postgres','supabase_admin')) OR public.has_role(auth.uid(),'platform_admin') OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='company_manager' AND company_id=_company_id) OR EXISTS (SELECT 1 FROM public.drivers WHERE user_id=auth.uid() AND company_id=_company_id)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT * INTO c FROM public.companies WHERE id=_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'COMPANY_NOT_FOUND'; END IF;
  IF c.is_demo OR c.is_internal OR c.billing_exempt OR (nullif(c.stripe_subscription_id,'') IS NOT NULL AND c.stripe_subscription_id NOT LIKE 'sub_test%' AND c.subscription_status IN ('active','trialing','past_due')) OR (c.subscription_source='none' AND c.lifecycle_state::text LIKE 'onboarding_%' AND c.requires_payment_method=true) THEN
    RETURN jsonb_build_object('state','ok','deadline',null,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt);
  END IF;
  IF c.billing_notice_sent_at IS NULL THEN
    RETURN jsonb_build_object('state','grace','deadline',null,'notice_sent_at',null,'exempt',c.billing_exempt);
  END IF;
  deadline := greatest(c.billing_notice_sent_at + interval '14 days',c.billing_block_after);
  RETURN jsonb_build_object('state',CASE WHEN now() >= deadline THEN 'blocked' ELSE 'grace' END,'deadline',deadline,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt);
END $$;
REVOKE ALL ON FUNCTION public.billing_gate_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.billing_gate_status(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_set_billing_gate(_company_id uuid,_exempt boolean,_block_after timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.companies;
BEGIN
  IF NOT public.has_role(auth.uid(),'platform_admin') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT * INTO c FROM public.companies WHERE id=_company_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'COMPANY_NOT_FOUND'; END IF;
  IF _block_after IS DISTINCT FROM c.billing_block_after THEN
    IF c.billing_notice_sent_at IS NULL THEN RAISE EXCEPTION 'BILLING_NOTICE_REQUIRED' USING ERRCODE='22023'; END IF;
    IF _block_after < c.billing_notice_sent_at + interval '14 days' THEN RAISE EXCEPTION 'BILLING_DEADLINE_TOO_EARLY' USING ERRCODE='22023'; END IF;
  END IF;
  UPDATE public.companies SET billing_exempt=_exempt,billing_block_after=_block_after WHERE id=_company_id;
  RETURN public.billing_gate_status(_company_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) TO authenticated;