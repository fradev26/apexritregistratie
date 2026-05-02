-- Add online status to drivers
ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS online_since timestamptz;

CREATE INDEX IF NOT EXISTS idx_drivers_company_online
  ON public.drivers (company_id, is_online)
  WHERE is_online = true;

-- Helper index for pool queries (open ritten per company)
CREATE INDEX IF NOT EXISTS idx_rides_pool_lookup
  ON public.rides (company_id, ride_status)
  WHERE driver_id IS NULL;

-- Helper index for "mijn ritten" per chauffeur (actieve states)
CREATE INDEX IF NOT EXISTS idx_rides_driver_active
  ON public.rides (driver_id, ride_status)
  WHERE ride_status IN ('assigned','started','arrived');