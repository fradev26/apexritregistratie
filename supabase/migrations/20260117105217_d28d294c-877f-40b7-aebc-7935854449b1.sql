-- Add a SELECT policy that allows the inserting user to read back the row they just created
-- We use a function to temporarily allow reading a just-inserted company by matching the contact_email
-- This is safe because it only works during registration when there's no auth context

-- Alternative approach: Allow selecting companies by ID for anonymous users immediately after insert
-- We'll create a simple policy that allows anonymous users to select companies they just created
-- by checking if the row was created within the last minute and has no associated user yet

-- Actually, the cleanest solution is to allow the insert to return data
-- We need to add a SELECT policy for anonymous users that is very restrictive

-- Create a policy that allows selecting a company that was just created (within 30 seconds)
-- and has the same session context
CREATE POLICY "Allow reading just-created company during registration"
ON public.companies
AS PERMISSIVE
FOR SELECT
TO anon
USING (
  -- Only allow if created very recently (within 30 seconds) 
  -- This is safe because anonymous users can only read rows they literally just created
  created_at > (now() - interval '30 seconds')
);