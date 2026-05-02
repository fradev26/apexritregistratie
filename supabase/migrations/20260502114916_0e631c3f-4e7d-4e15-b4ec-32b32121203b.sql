-- Smart driver suggestions for manager dispatch
-- Returns drivers with online status, active ride flag, optional distance ranking
CREATE OR REPLACE FUNCTION public.get_dispatch_driver_suggestions(
  company_uuid uuid,
  pickup_lat double precision DEFAULT NULL,
  pickup_lng double precision DEFAULT NULL
)
RETURNS TABLE (
  driver_id uuid,
  driver_name text,
  is_online boolean,
  has_active_ride boolean,
  active_ride_status text,
  vehicle_id uuid,
  nummerplaat text,
  last_known_lat double precision,
  last_known_lng double precision,
  distance_km double precision
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Security: only manager of this company or platform admin
  IF NOT (
    (get_user_company_id(auth.uid()) = company_uuid AND has_role(auth.uid(), 'company_manager'::app_role))
    OR has_role(auth.uid(), 'platform_admin'::app_role)
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  WITH active_rides AS (
    SELECT DISTINCT ON (r.driver_id)
      r.driver_id,
      r.ride_status::text AS status,
      r.start_lat,
      r.start_lng
    FROM rides r
    WHERE r.company_id = company_uuid
      AND r.driver_id IS NOT NULL
      AND r.ride_status IN ('assigned','started','arrived')
    ORDER BY r.driver_id, r.created_at DESC
  ),
  active_assignment AS (
    SELECT DISTINCT ON (a.driver_id)
      a.driver_id,
      a.vehicle_id,
      v.nummerplaat
    FROM assignments a
    LEFT JOIN vehicles v ON v.id = a.vehicle_id
    WHERE a.is_active = true
    ORDER BY a.driver_id, a.start_date DESC
  )
  SELECT
    d.id AS driver_id,
    d.name AS driver_name,
    COALESCE(d.is_online, false) AS is_online,
    (ar.driver_id IS NOT NULL) AS has_active_ride,
    ar.status AS active_ride_status,
    aa.vehicle_id,
    aa.nummerplaat,
    ar.start_lat AS last_known_lat,
    ar.start_lng AS last_known_lng,
    CASE
      WHEN pickup_lat IS NULL OR pickup_lng IS NULL
        OR ar.start_lat IS NULL OR ar.start_lng IS NULL THEN NULL
      ELSE
        -- Haversine in km (R = 6371)
        2 * 6371 * asin(sqrt(
          power(sin(radians(ar.start_lat - pickup_lat) / 2), 2)
          + cos(radians(pickup_lat)) * cos(radians(ar.start_lat))
          * power(sin(radians(ar.start_lng - pickup_lng) / 2), 2)
        ))
    END AS distance_km
  FROM drivers d
  LEFT JOIN active_rides ar ON ar.driver_id = d.id
  LEFT JOIN active_assignment aa ON aa.driver_id = d.id
  WHERE d.company_id = company_uuid
    AND d.status = 'active'
  ORDER BY
    -- 1) Free online drivers first
    (COALESCE(d.is_online, false) AND ar.driver_id IS NULL) DESC,
    -- 2) Online drivers (even if busy)
    COALESCE(d.is_online, false) DESC,
    -- 3) Closest by distance if available
    CASE
      WHEN pickup_lat IS NULL OR pickup_lng IS NULL THEN 1
      ELSE 0
    END,
    distance_km ASC NULLS LAST,
    d.name ASC;
END;
$$;

-- Allow authenticated users (RLS in function body restricts to manager/admin)
GRANT EXECUTE ON FUNCTION public.get_dispatch_driver_suggestions(uuid, double precision, double precision) TO authenticated;