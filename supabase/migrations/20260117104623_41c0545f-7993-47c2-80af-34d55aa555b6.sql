-- Drop all existing INSERT policies on companies to start fresh
DROP POLICY IF EXISTS "Anonymous users can create company during registration" ON public.companies;
DROP POLICY IF EXISTS "Platform admins can insert companies" ON public.companies;

-- Create a single permissive INSERT policy that allows:
-- 1. Anonymous users (for registration)
-- 2. Platform admins (for manual creation)
CREATE POLICY "Allow company registration and admin insert"
ON public.companies
FOR INSERT
TO public
WITH CHECK (
  -- Allow anonymous users (during registration - no auth context)
  auth.uid() IS NULL
  OR
  -- Allow platform admins
  has_role(auth.uid(), 'platform_admin')
);