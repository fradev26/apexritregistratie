-- Tighten access to sensitive data by requiring explicit app roles

-- company_api_credentials: require company_manager role (or platform_admin) for all operations
ALTER POLICY "Company managers can view their own API credentials" ON public.company_api_credentials
USING (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can insert their own API credentials" ON public.company_api_credentials
WITH CHECK (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can update their own API credentials" ON public.company_api_credentials
USING (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can delete their own API credentials" ON public.company_api_credentials
USING (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

-- drivers: require company_manager role for company-wide visibility; drivers may still see themselves
ALTER POLICY "Restrict driver visibility" ON public.drivers
USING (
  (user_id = auth.uid())
  OR (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can insert drivers" ON public.drivers
WITH CHECK (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can update their drivers" ON public.drivers
USING (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

ALTER POLICY "Company managers can delete their drivers" ON public.drivers
USING (
  (has_role(auth.uid(), 'company_manager'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

-- company_api_credentials_safe is a VIEW; it cannot have RLS policies. Ensure it is not selectable by anonymous users.
REVOKE ALL ON public.company_api_credentials_safe FROM anon;
REVOKE ALL ON public.company_api_credentials_safe FROM authenticated;
GRANT SELECT ON public.company_api_credentials_safe TO authenticated;
