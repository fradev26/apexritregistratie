
CREATE OR REPLACE FUNCTION public.get_admin_api_overview()
RETURNS TABLE (
  company_id uuid,
  company_name text,
  kbo_number text,
  environment text,
  auth_method text,
  is_active boolean,
  test_total integer,
  test_success_unique integer,
  test_completed_at timestamptz,
  rides_24h integer,
  errors_7d integer,
  last_error_at timestamptz,
  last_error_note text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  WITH cred AS (
    SELECT DISTINCT ON (cac.company_id)
      cac.company_id,
      cac.environment::text,
      cac.auth_method,
      cac.is_active,
      cac.test_phase_completed_at
    FROM company_api_credentials cac
    WHERE cac.provider = 'chiron'
    ORDER BY cac.company_id,
             CASE WHEN cac.environment = 'production' THEN 0 ELSE 1 END,
             cac.updated_at DESC
  ),
  test_agg AS (
    SELECT
      ctr.company_id,
      COUNT(*)::int AS total,
      COUNT(DISTINCT CASE WHEN ctr.success THEN ctr.ritnummer || '::' || ctr.status END)::int AS success_unique
    FROM chiron_test_rides ctr
    GROUP BY ctr.company_id
  ),
  rides_agg AS (
    SELECT
      r.company_id,
      COUNT(*) FILTER (WHERE r.created_at >= now() - interval '24 hours')::int AS rides_24h,
      COUNT(*) FILTER (WHERE r.is_error = true AND r.created_at >= now() - interval '7 days')::int AS errors_7d
    FROM rides r
    GROUP BY r.company_id
  ),
  last_err AS (
    SELECT DISTINCT ON (r.company_id)
      r.company_id,
      r.created_at AS last_error_at,
      r.manager_note AS last_error_note
    FROM rides r
    WHERE r.is_error = true
    ORDER BY r.company_id, r.created_at DESC
  )
  SELECT
    c.id AS company_id,
    c.name AS company_name,
    c.kbo_number,
    cred.environment,
    cred.auth_method,
    cred.is_active,
    COALESCE(t.total, 0) AS test_total,
    COALESCE(t.success_unique, 0) AS test_success_unique,
    cred.test_phase_completed_at AS test_completed_at,
    COALESCE(ra.rides_24h, 0) AS rides_24h,
    COALESCE(ra.errors_7d, 0) AS errors_7d,
    le.last_error_at,
    le.last_error_note
  FROM companies c
  INNER JOIN cred ON cred.company_id = c.id
  LEFT JOIN test_agg t ON t.company_id = c.id
  LEFT JOIN rides_agg ra ON ra.company_id = c.id
  LEFT JOIN last_err le ON le.company_id = c.id
  ORDER BY COALESCE(ra.errors_7d, 0) DESC, c.name ASC;
END;
$$;
