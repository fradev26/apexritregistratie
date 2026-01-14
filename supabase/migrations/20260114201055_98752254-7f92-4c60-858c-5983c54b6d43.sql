-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Anyone can view pricing plans" ON public.pricing_plans;

-- Create new policy that requires authentication
CREATE POLICY "Authenticated users can view pricing plans" 
ON public.pricing_plans 
FOR SELECT 
TO authenticated
USING (true);