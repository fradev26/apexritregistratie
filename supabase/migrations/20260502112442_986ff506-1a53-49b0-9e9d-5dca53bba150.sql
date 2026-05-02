-- ============================================================
-- FASE 1: Datamodel voor Dispatch Platform
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. ENUMS
CREATE TYPE public.ride_status AS ENUM (
  'draft', 'assigned', 'started', 'arrived', 'completed', 'cancelled'
);
CREATE TYPE public.payment_method AS ENUM ('cash', 'card', 'contract', 'app');
CREATE TYPE public.customer_type AS ENUM ('particulier', 'zakelijk', 'contract');

-- 2. CUSTOMERS
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  customer_type public.customer_type NOT NULL DEFAULT 'particulier',
  name text NOT NULL,
  phone text,
  email text,
  notes text,
  default_pickup_address text,
  default_dropoff_address text,
  company_name text,
  btw_number text,
  invoice_address text,
  contract_number text,
  contract_party text,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_customers_company ON public.customers(company_id) WHERE is_archived = false;
CREATE INDEX idx_customers_phone ON public.customers(company_id, phone) WHERE phone IS NOT NULL;
CREATE INDEX idx_customers_name_trgm ON public.customers USING gin(name gin_trgm_ops);

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company sees own customers" ON public.customers FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) OR company_id = get_driver_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));
CREATE POLICY "Managers + drivers can insert customers" ON public.customers FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()) OR company_id = get_driver_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));
CREATE POLICY "Managers can update customers" ON public.customers FOR UPDATE
  USING (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));
CREATE POLICY "Managers can delete customers" ON public.customers FOR DELETE
  USING (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));

CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. RIDES UITBREIDEN
ALTER TABLE public.rides
  ADD COLUMN customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  ADD COLUMN ride_status public.ride_status NOT NULL DEFAULT 'draft',
  ADD COLUMN pickup_address text,
  ADD COLUMN dropoff_address text,
  ADD COLUMN pickup_lat double precision,
  ADD COLUMN pickup_lng double precision,
  ADD COLUMN dropoff_lat double precision,
  ADD COLUMN dropoff_lng double precision,
  ADD COLUMN pickup_time timestamptz,
  ADD COLUMN price_eur numeric(10,2),
  ADD COLUMN payment_method public.payment_method,
  ADD COLUMN assigned_at timestamptz,
  ADD COLUMN arrived_at timestamptz,
  ADD COLUMN completed_at timestamptz,
  ADD COLUMN cancelled_at timestamptz,
  ADD COLUMN cancellation_reason text,
  ADD COLUMN created_by uuid,
  ADD COLUMN created_by_role text;

ALTER TABLE public.rides ALTER COLUMN driver_id DROP NOT NULL;
ALTER TABLE public.rides ALTER COLUMN vehicle_id DROP NOT NULL;

CREATE INDEX idx_rides_status ON public.rides(company_id, ride_status, pickup_time);
CREATE INDEX idx_rides_driver_active ON public.rides(driver_id, ride_status)
  WHERE ride_status IN ('assigned', 'started', 'arrived');
CREATE INDEX idx_rides_pool ON public.rides(company_id, ride_status)
  WHERE driver_id IS NULL AND ride_status = 'assigned';

-- 4. BACKFILL EERST (vóór de trigger zodat 'draft → completed' nog mag)
UPDATE public.rides SET
  ride_status = CASE
    WHEN chiron_status = 'aankomst' AND COALESCE(is_error, false) = false THEN 'completed'::ride_status
    WHEN chiron_status = 'vertrek' AND COALESCE(is_error, false) = false THEN 'started'::ride_status
    WHEN chiron_status = 'geannuleerd' THEN 'cancelled'::ride_status
    WHEN is_error = true THEN 'cancelled'::ride_status
    ELSE 'completed'::ride_status
  END,
  completed_at = CASE WHEN chiron_status = 'aankomst' THEN end_time ELSE completed_at END,
  cancelled_at = CASE WHEN chiron_status = 'geannuleerd' OR is_error = true THEN COALESCE(end_time, created_at) ELSE cancelled_at END,
  pickup_address = COALESCE(pickup_address, 'Onbekend'),
  dropoff_address = COALESCE(dropoff_address, 'Onbekend'),
  price_eur = COALESCE(price_eur, kostprijs_eur, 0)
WHERE ride_status = 'draft';

-- 5. STATE MACHINE TRIGGER (na backfill)
CREATE OR REPLACE FUNCTION public.validate_ride_state_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE valid_transitions text[];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.ride_status NOT IN ('draft', 'assigned') THEN
      RAISE EXCEPTION 'Invalid initial ride_status %, must be draft or assigned', NEW.ride_status;
    END IF;
    IF NEW.ride_status = 'assigned' AND NEW.driver_id IS NOT NULL AND NEW.assigned_at IS NULL THEN
      NEW.assigned_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.ride_status = OLD.ride_status THEN RETURN NEW; END IF;

  valid_transitions := CASE OLD.ride_status
    WHEN 'draft'     THEN ARRAY['assigned', 'cancelled']
    WHEN 'assigned'  THEN ARRAY['started', 'cancelled', 'draft']
    WHEN 'started'   THEN ARRAY['arrived', 'completed', 'cancelled']
    WHEN 'arrived'   THEN ARRAY['completed', 'cancelled']
    ELSE ARRAY[]::text[]
  END;

  IF NOT (NEW.ride_status::text = ANY(valid_transitions)) THEN
    RAISE EXCEPTION 'Invalid state transition: % -> % (allowed: %)',
      OLD.ride_status, NEW.ride_status, valid_transitions;
  END IF;

  IF NEW.ride_status = 'assigned' AND OLD.ride_status = 'draft' AND NEW.driver_id IS NOT NULL THEN
    NEW.assigned_at := COALESCE(NEW.assigned_at, now());
  END IF;
  IF NEW.ride_status = 'started' AND NEW.start_time IS NULL THEN NEW.start_time := now(); END IF;
  IF NEW.ride_status = 'arrived' AND NEW.arrived_at IS NULL THEN NEW.arrived_at := now(); END IF;
  IF NEW.ride_status = 'completed' THEN
    IF NEW.completed_at IS NULL THEN NEW.completed_at := now(); END IF;
    IF NEW.end_time IS NULL THEN NEW.end_time := now(); END IF;
  END IF;
  IF NEW.ride_status = 'cancelled' AND NEW.cancelled_at IS NULL THEN NEW.cancelled_at := now(); END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_ride_state
  BEFORE INSERT OR UPDATE OF ride_status ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.validate_ride_state_transition();

-- 6. RLS UPGRADE
DROP POLICY IF EXISTS "Restrict ride visibility" ON public.rides;
CREATE POLICY "Restrict ride visibility" ON public.rides FOR SELECT TO authenticated
  USING (
    driver_id IN (SELECT id FROM drivers WHERE user_id = auth.uid())
    OR (driver_id IS NULL AND ride_status = 'assigned' AND company_id = get_driver_company_id(auth.uid()))
    OR company_id = get_user_company_id(auth.uid())
    OR has_role(auth.uid(), 'platform_admin'::app_role)
  );

DROP POLICY IF EXISTS "Insert rides" ON public.rides;
CREATE POLICY "Insert rides" ON public.rides FOR INSERT
  WITH CHECK (
    company_id = get_driver_company_id(auth.uid())
    OR company_id = get_user_company_id(auth.uid())
    OR has_role(auth.uid(), 'platform_admin'::app_role)
  );

DROP POLICY IF EXISTS "Update rides" ON public.rides;
CREATE POLICY "Update rides" ON public.rides FOR UPDATE
  USING (
    driver_id IN (SELECT id FROM drivers WHERE user_id = auth.uid())
    OR (driver_id IS NULL AND company_id = get_driver_company_id(auth.uid()))
    OR company_id = get_user_company_id(auth.uid())
    OR has_role(auth.uid(), 'platform_admin'::app_role)
  );

-- 7. REALTIME
ALTER PUBLICATION supabase_realtime ADD TABLE public.customers;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.rides;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;