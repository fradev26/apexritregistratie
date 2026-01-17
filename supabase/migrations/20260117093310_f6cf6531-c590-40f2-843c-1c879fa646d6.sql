-- Drop the restrictive policy that's causing the conflict
DROP POLICY IF EXISTS "Anonymous users can create company during registration" ON public.companies;

-- Create as PERMISSIVE policy instead (default is PERMISSIVE when not specified)
CREATE POLICY "Anonymous users can create company during registration"
ON public.companies
FOR INSERT
TO anon
WITH CHECK (true);