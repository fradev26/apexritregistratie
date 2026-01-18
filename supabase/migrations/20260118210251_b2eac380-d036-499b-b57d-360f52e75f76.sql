-- Drop and recreate the companies_registration_confirmation view with SECURITY INVOKER
DROP VIEW IF EXISTS public.companies_registration_confirmation;

CREATE VIEW public.companies_registration_confirmation
WITH (security_invoker = true)
AS
SELECT 
    id,
    status,
    created_at
FROM public.companies
WHERE created_at > (now() - interval '30 seconds')
AND status = ANY (ARRAY['draft'::entity_status, 'active'::entity_status]);

-- Add comment explaining the view purpose
COMMENT ON VIEW public.companies_registration_confirmation IS 'Restricted view for anonymous registration confirmation. Only exposes recently created companies (last 30 seconds) for verification purposes. Uses SECURITY INVOKER.';