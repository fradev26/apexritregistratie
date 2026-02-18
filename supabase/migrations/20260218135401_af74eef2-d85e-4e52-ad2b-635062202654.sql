
CREATE OR REPLACE FUNCTION public.get_rides_stats(p_company_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result JSON;
  today_start TIMESTAMP WITH TIME ZONE;
  week_start TIMESTAMP WITH TIME ZONE;
  month_start TIMESTAMP WITH TIME ZONE;
BEGIN
  today_start := date_trunc('day', now());
  week_start := now() - interval '7 days';
  month_start := date_trunc('month', now());

  SELECT json_build_object(
    'total_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id),
    'completed_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL)),
    'in_progress_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'vertrek' AND (is_error = false OR is_error IS NULL)),
    'today_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= today_start),
    'week_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= week_start),
    'month_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= month_start)
  ) INTO result;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_admin_stats()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result JSON;
BEGIN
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
$function$;
