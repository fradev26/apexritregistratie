-- Fix 1: Restrict pricing_plans access
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Authenticated users can view pricing plans" ON public.pricing_plans;

-- Create a more restrictive policy - only managers viewing their selected plan or admins
CREATE POLICY "Users can view their selected plan or admins can view all"
ON public.pricing_plans
FOR SELECT
USING (
  -- Platform admins can view all plans (for management)
  has_role(auth.uid(), 'platform_admin')
  OR
  -- Company managers can view only their selected plan
  (
    has_role(auth.uid(), 'company_manager')
    AND id IN (
      SELECT selected_plan_id 
      FROM public.companies 
      WHERE id = get_user_company_id(auth.uid())
    )
  )
);

-- Fix 2: Add RLS to company_api_credentials_safe view
-- First enable RLS on the view (views inherit from base table, but we need explicit policy)
-- Since this is a view with security_invoker, it already respects the underlying table's RLS
-- However, we need to revoke direct access and ensure proper access control

-- Revoke any existing grants
REVOKE ALL ON public.company_api_credentials_safe FROM public;
REVOKE ALL ON public.company_api_credentials_safe FROM anon;
REVOKE ALL ON public.company_api_credentials_safe FROM authenticated;

-- Grant SELECT only to authenticated users (RLS on underlying table will filter)
GRANT SELECT ON public.company_api_credentials_safe TO authenticated;