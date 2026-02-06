-- Add RLS policy for drivers to check if their company has API credentials
-- This is safe because:
-- 1. Drivers can only see records for their OWN company
-- 2. The client_secret is encrypted (AES-256-GCM)
-- 3. The DriverApp query only selects non-sensitive metadata

CREATE POLICY "Drivers can check if their company has API credentials"
ON public.company_api_credentials
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'driver'::app_role) 
  AND company_id = get_driver_company_id(auth.uid())
);