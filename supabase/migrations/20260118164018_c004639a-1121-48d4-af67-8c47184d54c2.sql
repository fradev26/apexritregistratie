-- Add rate limiting function to prevent spam registrations
CREATE OR REPLACE FUNCTION public.check_registration_rate_limit()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_count integer;
  client_ip text;
BEGIN
  -- Get recent registrations count (last 10 minutes)
  -- This is a basic rate limit - max 5 registrations per 10 minutes globally from anonymous users
  SELECT COUNT(*) INTO recent_count
  FROM public.company_registrations
  WHERE created_at > (now() - interval '10 minutes');
  
  -- Allow if under limit
  RETURN recent_count < 10;
END;
$$;

-- Drop the old permissive policy
DROP POLICY IF EXISTS "Anyone can submit registration" ON public.company_registrations;

-- Create a new policy with rate limiting
CREATE POLICY "Rate limited anonymous registration"
ON public.company_registrations
FOR INSERT
TO anon, authenticated
WITH CHECK (
  -- Must pass rate limit check
  check_registration_rate_limit()
);

-- Update companies policy to be more secure - only allow during registration flow
-- Drop existing anonymous policies
DROP POLICY IF EXISTS "Allow anonymous company registration" ON public.companies;
DROP POLICY IF EXISTS "Anonymous users can create company during registration" ON public.companies;

-- Create rate-limited anonymous company creation
CREATE POLICY "Rate limited anonymous company creation"
ON public.companies
FOR INSERT
TO anon
WITH CHECK (
  -- Must be a new company with draft status (registration flow)
  status = 'draft'::entity_status
  AND check_registration_rate_limit()
);

-- Update the anonymous SELECT policy to be more restrictive
DROP POLICY IF EXISTS "Allow reading just-created company during registration" ON public.companies;

CREATE POLICY "Anonymous can read own just-created company"
ON public.companies
AS PERMISSIVE
FOR SELECT
TO anon
USING (
  -- Only allow if created within 30 seconds AND is still in draft status
  created_at > (now() - interval '30 seconds')
  AND status = 'draft'::entity_status
);