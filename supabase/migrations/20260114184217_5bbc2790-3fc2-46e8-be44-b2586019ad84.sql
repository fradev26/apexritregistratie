-- Add UPDATE policy for rides table (needed to update end_time, cost, distance, etc.)
CREATE POLICY "Update rides" 
ON public.rides 
FOR UPDATE 
USING (
  (company_id = get_driver_company_id(auth.uid())) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

-- Add DELETE policy for assignments table (was missing)
CREATE POLICY "Delete assignments" 
ON public.assignments 
FOR DELETE 
USING (
  (EXISTS (
    SELECT 1 FROM drivers d 
    WHERE d.id = assignments.driver_id 
    AND d.company_id = get_user_company_id(auth.uid())
  )) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);