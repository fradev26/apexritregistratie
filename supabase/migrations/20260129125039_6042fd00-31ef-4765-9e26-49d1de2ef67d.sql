-- Allow all company managers to view active pricing plans
-- This fixes the chicken-and-egg problem where new users couldn't see any plans
CREATE POLICY "Company managers can view active pricing plans"
  ON pricing_plans
  FOR SELECT
  USING (
    is_active = true 
    AND has_role(auth.uid(), 'company_manager'::app_role)
  );