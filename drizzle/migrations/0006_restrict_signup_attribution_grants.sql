REVOKE ALL ON public.company_signup_attribution FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.company_signup_attribution TO authenticated;
GRANT ALL ON public.company_signup_attribution TO service_role;