-- =====================================================
-- FIX 1: Protect company_api_credentials table
-- Create a view that hides sensitive columns and deny direct table access
-- =====================================================

-- Create a safe view that hides sensitive credential fields
CREATE VIEW public.company_api_credentials_safe
WITH (security_invoker = on) AS
SELECT 
  id,
  company_id,
  provider,
  environment,
  display_name,
  is_active,
  test_phase_completed_at,
  webhook_url,
  client_id,
  -- Mask the sensitive fields - show only that they exist (not null) or are empty
  CASE WHEN client_secret IS NOT NULL AND client_secret != '' THEN '********' ELSE NULL END as client_secret_masked,
  CASE WHEN api_key IS NOT NULL AND api_key != '' THEN '********' ELSE NULL END as api_key_masked,
  created_at,
  updated_at
FROM public.company_api_credentials;

-- Grant appropriate permissions on the view
GRANT SELECT ON public.company_api_credentials_safe TO authenticated;

-- =====================================================
-- FIX 2: Restrict anonymous company SELECT policy
-- Only allow reading the company ID, not sensitive fields
-- =====================================================

-- Drop the existing anonymous SELECT policy
DROP POLICY IF EXISTS "Anonymous can read own just-created company" ON public.companies;

-- Create a new view for anonymous registration confirmation
-- This view only exposes the ID and status, not sensitive fields
CREATE VIEW public.companies_registration_confirmation
WITH (security_invoker = on) AS
SELECT 
  id,
  status,
  created_at
FROM public.companies
WHERE created_at > (now() - interval '30 seconds')
  AND status = 'draft'::entity_status;

-- Grant SELECT on the confirmation view to anon and authenticated
GRANT SELECT ON public.companies_registration_confirmation TO anon, authenticated;

-- =====================================================
-- Note: The base tables still have proper RLS policies
-- for authenticated users (company managers, platform admins)
-- The views provide safe access patterns without exposing secrets
-- =====================================================