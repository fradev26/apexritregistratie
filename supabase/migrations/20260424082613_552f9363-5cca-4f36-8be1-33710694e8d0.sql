ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS afstand_km numeric(8,3),
  ADD COLUMN IF NOT EXISTS kostprijs_eur numeric(10,2),
  ADD COLUMN IF NOT EXISTS contractnummer text,
  ADD COLUMN IF NOT EXISTS contractant text,
  ADD COLUMN IF NOT EXISTS subregistratie text;

CREATE OR REPLACE FUNCTION public.validate_ride_chiron_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.contractnummer IS NOT NULL AND NEW.subregistratie IS NOT NULL THEN
    RAISE EXCEPTION 'Chiron rule violation: contractnummer en subregistratie zijn wederzijds uitsluitend';
  END IF;

  IF NEW.chiron_status = 'aankomst' AND NEW.kostprijs_eur IS NOT NULL AND NEW.kostprijs_eur = 0 THEN
    IF NEW.contractnummer IS NULL OR NEW.contractant IS NULL THEN
      RAISE EXCEPTION 'Chiron rule violation: kostprijs=0 vereist contractnummer en contractant';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rides_chiron_validation ON public.rides;
CREATE TRIGGER rides_chiron_validation
  BEFORE INSERT OR UPDATE ON public.rides
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_ride_chiron_rules();

ALTER TABLE public.chiron_test_rides
  ADD COLUMN IF NOT EXISTS error_codes text[];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='company_api_credentials' AND column_name='auth_method'
  ) THEN
    ALTER TABLE public.company_api_credentials
      ADD COLUMN auth_method text NOT NULL DEFAULT 'client_credentials',
      ADD COLUMN jwt_kid text,
      ADD COLUMN jwt_private_key text;

    ALTER TABLE public.company_api_credentials
      ADD CONSTRAINT chiron_auth_method_check
      CHECK (auth_method IN ('client_credentials','jwt_assertion'));
  END IF;
END$$;