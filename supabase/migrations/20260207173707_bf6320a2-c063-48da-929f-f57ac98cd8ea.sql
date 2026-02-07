-- Update get_rides_stats to exclude ERROR rides from in_progress count as well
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
  -- Calculate date boundaries
  today_start := date_trunc('day', now());
  week_start := now() - interval '7 days';
  month_start := date_trunc('month', now());

  SELECT json_build_object(
    'total_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id),
    'completed_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL)),
    'in_progress_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'vertrek' AND (is_error = false OR is_error IS NULL)),
    'today_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= today_start),
    'today_revenue', (SELECT COALESCE(SUM(cost), 0) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= today_start),
    'week_revenue', (SELECT COALESCE(SUM(cost), 0) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= week_start),
    'month_revenue', (SELECT COALESCE(SUM(cost), 0) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= month_start),
    'week_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= week_start),
    'month_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL) AND end_time >= month_start),
    'total_distance', (SELECT COALESCE(SUM(distance), 0) FROM rides WHERE company_id = p_company_id AND chiron_status = 'aankomst' AND (is_error = false OR is_error IS NULL))
  ) INTO result;

  RETURN result;
END;
$function$;