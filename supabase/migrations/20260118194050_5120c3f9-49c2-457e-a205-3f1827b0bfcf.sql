-- Fix: Allow anonymous users to create companies with status 'active' (not just 'draft')
-- This restores the registration flow that was broken by recent security hardening

-- Step 1: Update the RLS policy for anonymous company creation
DROP POLICY IF EXISTS "Rate limited anonymous company creation" ON public.companies;

CREATE POLICY "Rate limited anonymous company creation" ON public.companies
  FOR INSERT TO anon
  WITH CHECK (
    status IN ('draft', 'active') 
    AND check_registration_rate_limit()
  );

-- Step 2: Update the view to include both draft and active statuses
-- so the registration form can confirm creation of new companies
DROP VIEW IF EXISTS public.companies_registration_confirmation;

CREATE VIEW public.companies_registration_confirmation AS
SELECT id, status, created_at
FROM public.companies
WHERE created_at > (now() - interval '30 seconds')
  AND status IN ('draft', 'active');

-- Grant access to the view
GRANT SELECT ON public.companies_registration_confirmation TO anon;
GRANT SELECT ON public.companies_registration_confirmation TO authenticated;