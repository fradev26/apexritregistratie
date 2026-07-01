
ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS last_gps_lat double precision,
  ADD COLUMN IF NOT EXISTS last_gps_lng double precision,
  ADD COLUMN IF NOT EXISTS last_gps_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS accumulated_km numeric(8,3),
  ADD COLUMN IF NOT EXISTS accumulated_km_updated_at timestamp with time zone;
