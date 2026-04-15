
-- Drop the broken driver policy
DROP POLICY "Drivers can check if their company has API credentials" ON public.company_api_credentials;

-- Create fixed policy that doesn't depend on user_roles
CREATE POLICY "Drivers can check if their company has API credentials"
ON public.company_api_credentials
FOR SELECT
TO authenticated
USING (
  company_id = get_driver_company_id(auth.uid())
  AND get_driver_company_id(auth.uid()) IS NOT NULL
);
