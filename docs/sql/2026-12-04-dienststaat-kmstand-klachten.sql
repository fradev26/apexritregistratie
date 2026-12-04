-- AL TOEGEPAST op de productiedatabase op 4 december 2026 (rechtstreeks via SQL).
-- Bewust GEEN migratie: dit project registreert schemawijzigingen als Drizzle-migraties
-- (drizzle/migrations). Niet opnieuw als migratie toevoegen. Het script is idempotent.
-- Volgende schemawijzigingen via de Lovable-agent laten maken.

-- Dienststaat (art. 34 Besluit exploitatievoorwaarden IBP): kilometerstand bij begin en einde van de dienst.
-- Vervoerbewijs (art. 35, §1, 12°): "klachten" met tussenpersoon, vergunningverlenende gemeente en klachtenorgaan.

-- ============= 1. Klachtvermelding op companies =============
-- complaint_authority / complaint_phone blijven het klachtenorgaan.
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS licensing_municipality text,
  ADD COLUMN IF NOT EXISTS licensing_municipality_phone text,
  ADD COLUMN IF NOT EXISTS complaint_intermediary text;

-- Kolom-GRANT (zelfde witte-lijstmodel als K3): managers mogen deze velden zelf invullen.
GRANT UPDATE (licensing_municipality, licensing_municipality_phone, complaint_intermediary)
  ON public.companies TO authenticated;

-- ============= 2. Diensten (shifts) met kilometerstand =============
CREATE TABLE IF NOT EXISTS public.driver_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  start_odometer_km integer NOT NULL CHECK (start_odometer_km >= 0 AND start_odometer_km < 10000000),
  start_lat double precision,
  start_lng double precision,
  ended_at timestamptz,
  end_odometer_km integer CHECK (end_odometer_km IS NULL OR (end_odometer_km >= 0 AND end_odometer_km < 10000000)),
  end_lat double precision,
  end_lng double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT driver_shifts_end_consistent CHECK (
    (ended_at IS NULL AND end_odometer_km IS NULL)
    OR (ended_at IS NOT NULL AND end_odometer_km IS NOT NULL AND ended_at >= started_at AND end_odometer_km >= start_odometer_km)
  )
);

-- Eén open dienst per chauffeur.
CREATE UNIQUE INDEX IF NOT EXISTS driver_shifts_one_open_per_driver
  ON public.driver_shifts (driver_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS driver_shifts_company_started
  ON public.driver_shifts (company_id, started_at DESC);
CREATE INDEX IF NOT EXISTS driver_shifts_vehicle_started
  ON public.driver_shifts (vehicle_id, started_at DESC);

ALTER TABLE public.driver_shifts ENABLE ROW LEVEL SECURITY;

-- Lezen: eigen diensten (chauffeur), alle diensten van het bedrijf (manager), platform-admin.
DROP POLICY IF EXISTS "driver_shifts_select" ON public.driver_shifts;
CREATE POLICY "driver_shifts_select" ON public.driver_shifts
  FOR SELECT TO authenticated
  USING (
    driver_id IN (SELECT d.id FROM public.drivers d WHERE d.user_id = auth.uid())
    OR company_id = public.get_user_company_id(auth.uid())
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

-- Schrijven alleen via de RPC's hieronder (geen INSERT/UPDATE/DELETE-policies).
REVOKE INSERT, UPDATE, DELETE ON public.driver_shifts FROM anon, authenticated;
GRANT SELECT ON public.driver_shifts TO authenticated;

-- Start dienst: kilometerstand verplicht, mag niet lager zijn dan de laatst gekende stand van het voertuig.
CREATE OR REPLACE FUNCTION public.driver_start_shift(
  _odometer_km integer,
  _lat double precision DEFAULT NULL,
  _lng double precision DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d drivers;
  _vehicle uuid;
  _open driver_shifts;
  _last integer;
  _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO d FROM drivers WHERE user_id = auth.uid() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF _odometer_km IS NULL OR _odometer_km < 0 OR _odometer_km >= 10000000 THEN RAISE EXCEPTION 'INVALID_ODOMETER'; END IF;
  IF _lat IS NOT NULL AND (abs(_lat) > 90 OR _lng IS NULL OR abs(_lng) > 180) THEN RAISE EXCEPTION 'INVALID_LOCATION'; END IF;

  SELECT * INTO _open FROM driver_shifts WHERE driver_id = d.id AND ended_at IS NULL;
  IF FOUND THEN
    RETURN jsonb_build_object('result', 'already_open', 'shift_id', _open.id, 'start_odometer_km', _open.start_odometer_km);
  END IF;

  SELECT a.vehicle_id INTO _vehicle FROM assignments a WHERE a.driver_id = d.id AND a.is_active = true LIMIT 1;

  IF _vehicle IS NOT NULL THEN
    SELECT greatest(coalesce(max(end_odometer_km), 0), coalesce(max(start_odometer_km), 0)) INTO _last
      FROM driver_shifts WHERE vehicle_id = _vehicle;
    IF _last IS NOT NULL AND _odometer_km < _last THEN
      RETURN jsonb_build_object('error', 'ODOMETER_BELOW_LAST', 'last_odometer_km', _last);
    END IF;
  END IF;

  INSERT INTO driver_shifts (company_id, driver_id, vehicle_id, start_odometer_km, start_lat, start_lng)
  VALUES (d.company_id, d.id, _vehicle, _odometer_km, _lat, _lng)
  RETURNING id INTO _id;

  RETURN jsonb_build_object('result', 'started', 'shift_id', _id);
END $function$;

-- Einde dienst: kilometerstand verplicht en >= beginstand.
CREATE OR REPLACE FUNCTION public.driver_end_shift(
  _odometer_km integer,
  _lat double precision DEFAULT NULL,
  _lng double precision DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d drivers;
  s driver_shifts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO d FROM drivers WHERE user_id = auth.uid() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF _odometer_km IS NULL OR _odometer_km < 0 OR _odometer_km >= 10000000 THEN RAISE EXCEPTION 'INVALID_ODOMETER'; END IF;
  IF _lat IS NOT NULL AND (abs(_lat) > 90 OR _lng IS NULL OR abs(_lng) > 180) THEN RAISE EXCEPTION 'INVALID_LOCATION'; END IF;

  SELECT * INTO s FROM driver_shifts WHERE driver_id = d.id AND ended_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('result', 'no_open_shift'); END IF;
  IF _odometer_km < s.start_odometer_km THEN
    RETURN jsonb_build_object('error', 'ODOMETER_BELOW_START', 'start_odometer_km', s.start_odometer_km);
  END IF;

  UPDATE driver_shifts
     SET ended_at = greatest(now(), started_at), end_odometer_km = _odometer_km, end_lat = _lat, end_lng = _lng
   WHERE id = s.id;

  RETURN jsonb_build_object('result', 'ended', 'shift_id', s.id, 'distance_km', _odometer_km - s.start_odometer_km);
END $function$;

REVOKE ALL ON FUNCTION public.driver_start_shift(integer, double precision, double precision) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.driver_end_shift(integer, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.driver_start_shift(integer, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.driver_end_shift(integer, double precision, double precision) TO authenticated;
