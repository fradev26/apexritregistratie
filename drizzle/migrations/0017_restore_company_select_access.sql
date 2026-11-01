-- Restore wildcard company reads after historical migration 0004.
-- Row-level security continues to restrict reads to authorized companies.
-- Signup attribution remains isolated in company_signup_attribution.
GRANT SELECT ON TABLE public.companies TO anon, authenticated;
GRANT ALL ON TABLE public.companies TO service_role;