-- Allow sales users to view ALL pipeline leads (read-only).
-- Mutation policies (INSERT/UPDATE) blijven beperkt via is_sales_with_access.
DROP POLICY IF EXISTS "Sales can view accessible leads" ON public.pipeline_leads;

CREATE POLICY "Sales can view all leads"
ON public.pipeline_leads
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'sales'::app_role));

-- Sales mogen ook notities en categorieën zien voor alle leads (read-only).
DROP POLICY IF EXISTS "Sales view notes accessible" ON public.lead_notes;
CREATE POLICY "Sales view all notes"
ON public.lead_notes
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'sales'::app_role));

DROP POLICY IF EXISTS "Sales view accessible assignments" ON public.lead_category_assignments;
CREATE POLICY "Sales view all assignments"
ON public.lead_category_assignments
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'sales'::app_role));