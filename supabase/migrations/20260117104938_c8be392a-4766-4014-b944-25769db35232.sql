-- Drop the existing policy
DROP POLICY IF EXISTS "Allow company registration and admin insert" ON public.companies;

-- Create an EXPLICITLY PERMISSIVE policy for anonymous registration
-- Using AS PERMISSIVE to ensure it's not restrictive
CREATE POLICY "Allow anonymous company registration"
ON public.companies
AS PERMISSIVE
FOR INSERT
TO anon
WITH CHECK (true);

-- Create a separate PERMISSIVE policy for platform admins
CREATE POLICY "Platform admins can insert companies"
ON public.companies
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));