-- Drop and recreate the view with explicit SECURITY INVOKER
DROP VIEW IF EXISTS public.company_api_credentials_safe;

CREATE VIEW public.company_api_credentials_safe
WITH (security_invoker = true)
AS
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
    CASE
        WHEN client_secret IS NOT NULL AND client_secret <> '' THEN '********'
        ELSE NULL
    END AS client_secret_masked,
    CASE
        WHEN api_key IS NOT NULL AND api_key <> '' THEN '********'
        ELSE NULL
    END AS api_key_masked,
    created_at,
    updated_at
FROM public.company_api_credentials;

-- Add comment explaining the view purpose
COMMENT ON VIEW public.company_api_credentials_safe IS 'Safe view that masks sensitive API credentials for display purposes. Uses SECURITY INVOKER to respect RLS policies of the querying user.';