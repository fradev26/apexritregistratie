-- Update companies SELECT policy to also allow drivers to view their company
DROP POLICY IF EXISTS "Company managers can view their own company" ON public.companies;

CREATE POLICY "Users can view their own company" 
ON public.companies 
FOR SELECT 
USING (
  id = get_user_company_id(auth.uid()) 
  OR id = get_driver_company_id(auth.uid())
  OR has_role(auth.uid(), 'platform_admin')
);