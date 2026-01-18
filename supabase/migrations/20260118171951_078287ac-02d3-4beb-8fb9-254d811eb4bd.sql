-- Phase 1: Critical RLS Policy Fixes

-- 1.1 Fix drivers SELECT policy - restrict driver visibility to self only
-- Managers can still see all drivers in their company
DROP POLICY IF EXISTS "Company managers can view their drivers" ON public.drivers;

CREATE POLICY "Restrict driver visibility" ON public.drivers
FOR SELECT TO authenticated
USING (
  (user_id = auth.uid()) OR 
  (company_id = get_user_company_id(auth.uid())) OR 
  has_role(auth.uid(), 'platform_admin'::app_role)
);

-- 1.2 Fix rides SELECT policy - restrict ride visibility
-- Drivers can only see their own rides, managers see all company rides
DROP POLICY IF EXISTS "View rides" ON public.rides;

CREATE POLICY "Restrict ride visibility" ON public.rides
FOR SELECT TO authenticated
USING (
  (driver_id IN (SELECT id FROM public.drivers WHERE user_id = auth.uid())) OR
  (company_id = get_user_company_id(auth.uid())) OR
  has_role(auth.uid(), 'platform_admin'::app_role)
);

-- 1.3 Strengthen chat_messages SELECT policy with explicit role check
DROP POLICY IF EXISTS "Company managers can view their chat messages" ON public.chat_messages;

CREATE POLICY "Company managers can view their chat messages" ON public.chat_messages
FOR SELECT TO authenticated
USING (
  (company_id = get_user_company_id(auth.uid()) AND has_role(auth.uid(), 'company_manager'::app_role)) OR
  has_role(auth.uid(), 'platform_admin'::app_role)
);