CREATE TABLE public.company_signup_attribution (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  signup_source text,
  signup_medium text,
  signup_campaign text,
  signup_gclid text,
  signup_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz DEFAULT now()
);
GRANT SELECT ON public.company_signup_attribution TO authenticated;
GRANT ALL ON public.company_signup_attribution TO service_role;
ALTER TABLE public.company_signup_attribution ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Managers and admins read signup attribution" ON public.company_signup_attribution
FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'platform_admin')
  OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid()
    AND r.role = 'company_manager' AND r.company_id = company_signup_attribution.company_id)
);
INSERT INTO public.company_signup_attribution (company_id, signup_source, signup_medium, signup_campaign, signup_gclid, signup_at)
SELECT id, signup_source, signup_medium, signup_campaign, signup_gclid, COALESCE(signup_at, now())
FROM public.companies
WHERE signup_at IS NOT NULL OR signup_source IS NOT NULL OR signup_medium IS NOT NULL
   OR signup_campaign IS NOT NULL OR signup_gclid IS NOT NULL;
CREATE OR REPLACE FUNCTION public.get_company_signup_attribution(p_company_id uuid)
RETURNS TABLE(signup_source text, signup_medium text, signup_campaign text, signup_gclid text, signup_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'platform_admin') OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid()
      AND role = 'company_manager' AND company_id = p_company_id
  )) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT a.signup_source, a.signup_medium, a.signup_campaign, a.signup_gclid, a.signup_at
  FROM public.company_signup_attribution a WHERE a.company_id = p_company_id;
END $$;
COMMENT ON COLUMN public.companies.signup_source IS 'DEPRECATED: replaced by public.company_signup_attribution.signup_source';
COMMENT ON COLUMN public.companies.signup_medium IS 'DEPRECATED: replaced by public.company_signup_attribution.signup_medium';
COMMENT ON COLUMN public.companies.signup_campaign IS 'DEPRECATED: replaced by public.company_signup_attribution.signup_campaign';
COMMENT ON COLUMN public.companies.signup_gclid IS 'DEPRECATED: replaced by public.company_signup_attribution.signup_gclid';
COMMENT ON COLUMN public.companies.signup_at IS 'DEPRECATED: replaced by public.company_signup_attribution.signup_at';