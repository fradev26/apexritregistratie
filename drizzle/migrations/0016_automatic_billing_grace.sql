ALTER TABLE public.companies ADD COLUMN billing_grace_started_at timestamptz;
COMMENT ON COLUMN public.companies.billing_notice_sent_at IS 'DEPRECATED: no billing reminder is sent; deadlines use billing_grace_started_at';
CREATE OR REPLACE FUNCTION public.billing_gate_status(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.companies; deadline timestamptz;
BEGIN
 IF NOT (coalesce(auth.role(),'')='service_role' OR (auth.uid() IS NULL AND session_user IN ('postgres','supabase_admin')) OR public.has_role(auth.uid(),'platform_admin') OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='company_manager' AND company_id=_company_id) OR EXISTS(SELECT 1 FROM public.drivers WHERE user_id=auth.uid() AND company_id=_company_id)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.companies WHERE id=_company_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'COMPANY_NOT_FOUND'; END IF;
 IF c.is_demo OR c.is_internal OR c.billing_exempt OR (nullif(c.stripe_subscription_id,'') IS NOT NULL AND c.stripe_subscription_id NOT LIKE 'sub_test%' AND c.subscription_status IN ('active','trialing','past_due')) OR (c.subscription_source='none' AND c.lifecycle_state::text LIKE 'onboarding_%' AND c.requires_payment_method=true) THEN
 RETURN jsonb_build_object('state','ok','deadline',null,'grace_started_at',c.billing_grace_started_at,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt);
 END IF;
 IF c.billing_grace_started_at IS NULL THEN RETURN jsonb_build_object('state','grace','deadline',null,'grace_started_at',null,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt); END IF;
 deadline := greatest(c.billing_grace_started_at+interval '14 days',c.billing_block_after);
 RETURN jsonb_build_object('state',CASE WHEN now()>=deadline THEN 'blocked' ELSE 'grace' END,'deadline',deadline,'grace_started_at',c.billing_grace_started_at,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt);
END $$;
REVOKE ALL ON FUNCTION public.billing_gate_status(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.billing_gate_status(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.refresh_billing_grace(_company_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT (coalesce(auth.role(),'')='service_role' OR (auth.uid() IS NULL AND session_user IN ('postgres','supabase_admin')) OR public.has_role(auth.uid(),'platform_admin')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 UPDATE public.companies c SET billing_grace_started_at=CASE WHEN public.billing_gate_status(c.id)->>'state'='ok' THEN NULL ELSE coalesce(c.billing_grace_started_at,now()) END
 WHERE (_company_id IS NULL OR c.id=_company_id) AND ((public.billing_gate_status(c.id)->>'state'='ok' AND c.billing_grace_started_at IS NOT NULL) OR (public.billing_gate_status(c.id)->>'state'<>'ok' AND c.billing_grace_started_at IS NULL));
END $$;
REVOKE ALL ON FUNCTION public.refresh_billing_grace(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_billing_grace(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.guard_billing_grace_started_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NEW.billing_grace_started_at IS DISTINCT FROM OLD.billing_grace_started_at THEN RAISE EXCEPTION 'apex_company_field_guard: billing_grace_started_at' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_billing_grace_started_at BEFORE UPDATE OF billing_grace_started_at ON public.companies FOR EACH ROW EXECUTE FUNCTION public.guard_billing_grace_started_at();
CREATE OR REPLACE FUNCTION public.admin_set_billing_gate(_company_id uuid,_exempt boolean,_block_after timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.companies; minimum timestamptz;
BEGIN
 IF NOT public.has_role(auth.uid(),'platform_admin') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.companies WHERE id=_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'COMPANY_NOT_FOUND'; END IF;
 IF _block_after IS DISTINCT FROM c.billing_block_after THEN
 IF c.billing_grace_started_at IS NULL THEN RAISE EXCEPTION 'BILLING_GRACE_START_REQUIRED' USING ERRCODE='22023'; END IF;
 minimum:=greatest(c.billing_grace_started_at+interval '14 days',c.billing_block_after);
 IF _block_after IS NULL OR _block_after<=minimum THEN RAISE EXCEPTION 'BILLING_DEADLINE_TOO_EARLY' USING ERRCODE='22023'; END IF;
 END IF;
 UPDATE public.companies SET billing_exempt=_exempt,billing_block_after=_block_after WHERE id=_company_id;
 PERFORM public.refresh_billing_grace(_company_id);
 RETURN public.billing_gate_status(_company_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) TO authenticated;