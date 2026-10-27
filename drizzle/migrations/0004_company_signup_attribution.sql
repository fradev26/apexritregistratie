ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS signup_source text, ADD COLUMN IF NOT EXISTS signup_medium text, ADD COLUMN IF NOT EXISTS signup_campaign text, ADD COLUMN IF NOT EXISTS signup_gclid text, ADD COLUMN IF NOT EXISTS signup_at timestamptz;
-- Drivers and managers share the authenticated database role. Grant only pre-existing columns directly; expose attribution through an authorized RPC.
REVOKE SELECT ON public.companies FROM anon, authenticated;
DO $$ DECLARE cols text; BEGIN SELECT string_agg(quote_ident(attname), ', ') INTO cols FROM pg_attribute WHERE attrelid='public.companies'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN ('signup_source','signup_medium','signup_campaign','signup_gclid','signup_at'); EXECUTE 'GRANT SELECT (' || cols || ') ON public.companies TO anon, authenticated'; END $$;
CREATE OR REPLACE FUNCTION public.get_company_signup_attribution(p_company_id uuid)
RETURNS TABLE(signup_source text, signup_medium text, signup_campaign text, signup_gclid text, signup_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT (public.has_role(auth.uid(),'platform_admin') OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='company_manager' AND company_id=p_company_id)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
RETURN QUERY SELECT c.signup_source,c.signup_medium,c.signup_campaign,c.signup_gclid,c.signup_at FROM public.companies c WHERE c.id=p_company_id;
END $$;
REVOKE ALL ON FUNCTION public.get_company_signup_attribution(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_company_signup_attribution(uuid) TO authenticated,service_role;
COMMENT ON FUNCTION public.get_company_signup_attribution(uuid) IS 'Manager/admin-only read of advertising attribution; drivers cannot read signup identifiers.';