-- =============================================================
-- 1. DATA RETENTION POLICY - Cleanup old ride location data
-- =============================================================

-- Create a function to cleanup old ride data (keep 1 year)
CREATE OR REPLACE FUNCTION public.cleanup_old_ride_data()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete rides older than 1 year
  -- Only delete the location-specific data, keep core ride info for compliance
  -- We'll set location data to NULL rather than deleting entire records
  UPDATE public.rides
  SET 
    start_lat = NULL,
    start_lng = NULL,
    end_lat = NULL,
    end_lng = NULL
  WHERE created_at < (NOW() - INTERVAL '1 year')
    AND (start_lat IS NOT NULL OR end_lat IS NOT NULL);
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  
  -- Log the cleanup action
  INSERT INTO public.admin_activity_log (admin_user_id, action, entity_type, details)
  SELECT 
    (SELECT user_id FROM public.user_roles WHERE role = 'platform_admin' LIMIT 1),
    'data_retention_cleanup',
    'rides',
    jsonb_build_object('anonymized_rides_count', deleted_count, 'retention_period', '1 year');
  
  RETURN deleted_count;
END;
$$;

-- Grant execute to service role only (for cron jobs)
REVOKE ALL ON FUNCTION public.cleanup_old_ride_data() FROM PUBLIC;

-- =============================================================
-- 2. ENABLE PG_CRON FOR AUTOMATIC CLEANUP (monthly)
-- =============================================================

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- =============================================================
-- 3. MOVE EXTENSIONS TO DEDICATED SCHEMA (cleanup)
-- =============================================================

-- Create extensions schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS extensions;

-- Note: Some extensions can't be moved after creation, 
-- but new extensions should go in the extensions schema
-- This is mainly documentation for future reference

-- Add a comment for documentation
COMMENT ON SCHEMA extensions IS 'Dedicated schema for database extensions. New extensions should be created here.';