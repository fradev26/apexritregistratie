-- Drop the existing UPDATE policy
DROP POLICY IF EXISTS "Update rides" ON public.rides;

-- Create new policy that allows company managers to update rides (for notes and error marking)
CREATE POLICY "Update rides" ON public.rides
FOR UPDATE
USING (
  (company_id = get_driver_company_id(auth.uid())) OR 
  (company_id = get_user_company_id(auth.uid())) OR
  has_role(auth.uid(), 'platform_admin'::app_role)
);