-- Admin activity log for audit trail
CREATE TABLE public.admin_activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.admin_activity_log ENABLE ROW LEVEL SECURITY;

-- Only platform admins can access
CREATE POLICY "Platform admins can view activity log"
ON public.admin_activity_log
FOR SELECT
USING (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Platform admins can insert activity log"
ON public.admin_activity_log
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'platform_admin'));

-- Create index for faster queries
CREATE INDEX idx_admin_activity_log_created_at ON public.admin_activity_log(created_at DESC);
CREATE INDEX idx_admin_activity_log_entity ON public.admin_activity_log(entity_type, entity_id);

-- Create a function to get admin stats (SECURITY DEFINER to bypass RLS)
CREATE OR REPLACE FUNCTION public.get_admin_stats()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  -- Check if user is platform admin
  IF NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT json_build_object(
    'registrations_24h', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '24 hours'),
    'registrations_7d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '7 days'),
    'registrations_30d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '30 days'),
    'registrations_prev_7d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '14 days' AND created_at <= now() - interval '7 days'),
    'pending_registrations', (SELECT COUNT(*) FROM company_registrations WHERE status = 'pending'),
    'total_companies', (SELECT COUNT(*) FROM companies),
    'active_companies', (SELECT COUNT(*) FROM companies WHERE status = 'active'),
    'companies_with_api', (SELECT COUNT(DISTINCT c.id) FROM companies c INNER JOIN company_api_credentials api ON api.company_id = c.id WHERE api.is_active = true AND api.provider = 'chiron'),
    'companies_with_plan', (SELECT COUNT(*) FROM companies WHERE selected_plan_id IS NOT NULL),
    'companies_onboarding_complete', (SELECT COUNT(*) FROM companies WHERE onboarding_completed_at IS NOT NULL),
    'total_vehicles', (SELECT COUNT(*) FROM vehicles),
    'total_drivers', (SELECT COUNT(*) FROM drivers),
    'total_rides', (SELECT COUNT(*) FROM rides),
    'rides_24h', (SELECT COUNT(*) FROM rides WHERE created_at > now() - interval '24 hours'),
    'rides_7d', (SELECT COUNT(*) FROM rides WHERE created_at > now() - interval '7 days'),
    'avg_activation_days', (
      SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (onboarding_completed_at - created_at)) / 86400), 0)
      FROM companies 
      WHERE onboarding_completed_at IS NOT NULL
    )
  ) INTO result;

  RETURN result;
END;
$$;

-- Function to get company details for admin
CREATE OR REPLACE FUNCTION public.get_admin_company_details(company_uuid UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT json_build_object(
    'company', (SELECT row_to_json(c.*) FROM companies c WHERE c.id = company_uuid),
    'vehicles_count', (SELECT COUNT(*) FROM vehicles WHERE company_id = company_uuid),
    'drivers_count', (SELECT COUNT(*) FROM drivers WHERE company_id = company_uuid),
    'rides_count', (SELECT COUNT(*) FROM rides WHERE company_id = company_uuid),
    'api_credentials', (SELECT json_agg(row_to_json(api.*)) FROM company_api_credentials api WHERE api.company_id = company_uuid),
    'documents', (SELECT json_agg(row_to_json(doc.*)) FROM company_documents doc WHERE doc.company_id = company_uuid),
    'last_ride', (SELECT MAX(created_at) FROM rides WHERE company_id = company_uuid)
  ) INTO result;

  RETURN result;
END;
$$;