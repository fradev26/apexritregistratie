ALTER TABLE public.companies ADD COLUMN billing_exempt boolean NOT NULL DEFAULT false, ADD COLUMN billing_notice_sent_at timestamptz, ADD COLUMN billing_block_after timestamptz;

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
  deadline := coalesce(c.billing_block_after,c.billing_notice_sent_at + interval '14 days');
  RETURN jsonb_build_object('state',CASE WHEN deadline IS NOT NULL AND now() >= deadline THEN 'blocked' ELSE 'grace' END,'deadline',deadline,'notice_sent_at',c.billing_notice_sent_at,'exempt',c.billing_exempt);
END $$;
REVOKE ALL ON FUNCTION public.billing_gate_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.billing_gate_status(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_billing_gate_list()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'platform_admin') AND coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('company_id',c.id,'name',c.name,'billing_block_after',c.billing_block_after) || public.billing_gate_status(c.id) ORDER BY c.name) FROM public.companies c WHERE NOT c.is_demo AND NOT c.is_internal AND (c.billing_exempt OR public.billing_gate_status(c.id)->>'state'<>'ok')),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_billing_gate_list() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_billing_gate_list() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_set_billing_gate(_company_id uuid,_exempt boolean,_block_after timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'platform_admin') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 UPDATE public.companies SET billing_exempt=_exempt,billing_block_after=_block_after WHERE id=_company_id;
 RETURN public.billing_gate_status(_company_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_billing_gate(uuid,boolean,timestamptz) TO authenticated;

-- Protect new fields without altering any existing company grants.
DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.guard_company_protected_fields()'::regprocedure) INTO def;
 def:=replace(def,'''payment_status'',''requires_payment_method''','''billing_exempt'',''billing_notice_sent_at'',''billing_block_after'',''payment_status'',''requires_payment_method''');
 EXECUTE def;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_ride_billing_gate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' OR (TG_OP='UPDATE' AND NEW.ride_status='started' AND OLD.ride_status IS DISTINCT FROM NEW.ride_status) THEN
   IF public.billing_gate_status(NEW.company_id)->>'state'='blocked' THEN RAISE EXCEPTION 'BILLING_BLOCKED' USING ERRCODE='P0001'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_ride_billing_gate() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER enforce_ride_billing_gate BEFORE INSERT OR UPDATE OF ride_status ON public.rides FOR EACH ROW EXECUTE FUNCTION public.enforce_ride_billing_gate();

-- Replace only the obsolete payment gate; preserve authorization, permit and Chiron checks.
DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public._chiron_ride_gate(public.rides,boolean,boolean)'::regprocedure) INTO def;
 def:=regexp_replace(def,'  IF NOT _skip_payment AND c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN \(''past_due'',''failed''\) THEN.*?  END IF;',E'  IF public.billing_gate_status(_ride.company_id)->>''state'' = ''blocked'' THEN\n    RAISE EXCEPTION ''BILLING_BLOCKED'';\n  END IF;','s');
 IF position('PAYMENT_OVERDUE' in def)>0 OR position('BILLING_BLOCKED' in def)=0 THEN RAISE EXCEPTION 'GATE_REPLACEMENT_FAILED'; END IF;
 EXECUTE def;
END $$;

-- Only a verified remediation subscription may replace a manual source choice.
CREATE OR REPLACE FUNCTION public.confirm_billing_remediation(_company_id uuid,_subscription_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 UPDATE public.companies SET subscription_source='stripe',lifecycle_state='active_paid_subscription',requires_payment_method=false WHERE id=_company_id AND stripe_subscription_id=_subscription_id AND _subscription_id NOT LIKE 'sub_test%' AND subscription_status IN ('active','trialing','past_due') AND NOT is_demo AND NOT is_internal;
END $$;
REVOKE ALL ON FUNCTION public.confirm_billing_remediation(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_billing_remediation(uuid,text) TO service_role;