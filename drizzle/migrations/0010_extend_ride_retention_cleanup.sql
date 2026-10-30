CREATE OR REPLACE FUNCTION public.cleanup_old_ride_data()
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE deleted_count INTEGER;
BEGIN
  -- Locatiegegevens van ritten ouder dan 1 jaar wissen; kerngegevens blijven voor compliance.
  UPDATE public.rides SET
    start_lat = NULL, start_lng = NULL, end_lat = NULL, end_lng = NULL,
    pickup_lat = NULL, pickup_lng = NULL, dropoff_lat = NULL, dropoff_lng = NULL,
    pickup_address = NULL, dropoff_address = NULL,
    last_gps_lat = NULL, last_gps_lng = NULL, last_gps_at = NULL
  WHERE created_at < (NOW() - INTERVAL '1 year')
    AND (start_lat IS NOT NULL OR start_lng IS NOT NULL OR end_lat IS NOT NULL OR end_lng IS NOT NULL
      OR pickup_lat IS NOT NULL OR pickup_lng IS NOT NULL OR dropoff_lat IS NOT NULL OR dropoff_lng IS NOT NULL
      OR pickup_address IS NOT NULL OR dropoff_address IS NOT NULL
      OR last_gps_lat IS NOT NULL OR last_gps_lng IS NOT NULL OR last_gps_at IS NOT NULL);
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  INSERT INTO public.admin_activity_log (admin_user_id, action, entity_type, details)
  SELECT (SELECT user_id FROM public.user_roles WHERE role = 'platform_admin' LIMIT 1),
    'data_retention_cleanup', 'rides',
    jsonb_build_object('anonymized_rides_count', deleted_count, 'retention_period', '1 year');
  RETURN deleted_count;
END;
$function$;