-- Allow anonymous users to create companies during self-service registration
CREATE POLICY "Anonymous users can create company during registration"
ON public.companies
FOR INSERT
TO anon
WITH CHECK (true);