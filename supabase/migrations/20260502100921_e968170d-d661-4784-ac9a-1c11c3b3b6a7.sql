
-- 1. Cleanup corrupte rit ionmobiliteitplus
UPDATE public.rides
SET is_error = false,
    end_time = COALESCE(end_time, now()),
    manager_note = COALESCE(manager_note, '') || ' [Auto-cleanup: rit geannuleerd na CH1304 productie-activatie fout]'
WHERE ritnummer = 'RIT-MOO4K9E7-DQGRQS'
  AND chiron_status = 'geannuleerd'
  AND is_error = true;

-- 2. Audit log tabel voor alle Chiron API calls
CREATE TABLE IF NOT EXISTS public.chiron_api_calls (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid,
  ritnummer text,
  direction text NOT NULL CHECK (direction IN ('vertrek', 'aankomst', 'oauth')),
  http_status integer,
  request_payload jsonb,
  response_body jsonb,
  error_codes text[],
  success boolean NOT NULL DEFAULT false,
  environment text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chiron_api_calls_company ON public.chiron_api_calls(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chiron_api_calls_ritnummer ON public.chiron_api_calls(ritnummer);
CREATE INDEX IF NOT EXISTS idx_chiron_api_calls_errors ON public.chiron_api_calls(created_at DESC) WHERE success = false;

ALTER TABLE public.chiron_api_calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage all chiron api calls"
ON public.chiron_api_calls
FOR ALL
USING (has_role(auth.uid(), 'platform_admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Managers view own company chiron api calls"
ON public.chiron_api_calls
FOR SELECT
USING (company_id = get_user_company_id(auth.uid()));

-- 3. Validatie trigger voor rides state-consistentie
CREATE OR REPLACE FUNCTION public.validate_ride_status_consistency()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Geannuleerde rit mag geen error meer zijn
  IF NEW.chiron_status = 'geannuleerd' AND NEW.is_error = true THEN
    RAISE EXCEPTION 'State inconsistency: rit % is geannuleerd maar is_error=true', NEW.ritnummer;
  END IF;

  -- Aankomst zonder fout vereist end_time
  IF NEW.chiron_status = 'aankomst' AND COALESCE(NEW.is_error, false) = false AND NEW.end_time IS NULL THEN
    RAISE EXCEPTION 'State inconsistency: rit % heeft aankomst-status zonder end_time', NEW.ritnummer;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_ride_status_consistency ON public.rides;
CREATE TRIGGER trg_validate_ride_status_consistency
BEFORE INSERT OR UPDATE ON public.rides
FOR EACH ROW
EXECUTE FUNCTION public.validate_ride_status_consistency();
