
-- 1) Rides: auto-close markers
ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS auto_close_reason text NULL,
  ADD COLUMN IF NOT EXISTS auto_closed_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS chiron_retry_until timestamptz NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rides_auto_close_reason_check') THEN
    ALTER TABLE public.rides
      ADD CONSTRAINT rides_auto_close_reason_check
      CHECK (auto_close_reason IS NULL OR auto_close_reason IN ('auto_completed_timeout','auto_completed_abandoned'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_rides_auto_close_candidates
  ON public.rides (ride_status, start_time)
  WHERE ride_status IN ('started','arrived') AND auto_close_reason IS NULL;

CREATE INDEX IF NOT EXISTS idx_rides_auto_close_retry
  ON public.rides (chiron_retry_until)
  WHERE auto_close_reason IS NOT NULL AND chiron_status <> 'aankomst' AND chiron_retry_until IS NOT NULL;

-- 2) Audit table
CREATE TABLE IF NOT EXISTS public.ride_auto_close_audit (
  id            uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ride_id       uuid NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  company_id    uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ritnummer     text NOT NULL,
  reason        text NOT NULL CHECK (reason IN ('auto_completed_timeout','auto_completed_abandoned')),
  closed_at     timestamptz NOT NULL DEFAULT now(),
  chiron_success boolean NOT NULL DEFAULT false,
  chiron_error  text NULL,
  end_lat       double precision NULL,
  end_lng       double precision NULL,
  accumulated_km numeric NULL,
  original_start_time timestamptz NULL,
  payload       jsonb NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ride_id, reason)
);

CREATE INDEX IF NOT EXISTS idx_ride_auto_close_audit_company ON public.ride_auto_close_audit (company_id, closed_at DESC);

GRANT SELECT ON public.ride_auto_close_audit TO authenticated;
GRANT ALL ON public.ride_auto_close_audit TO service_role;

ALTER TABLE public.ride_auto_close_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Company members can read own auto-close audit" ON public.ride_auto_close_audit;
CREATE POLICY "Company members can read own auto-close audit"
  ON public.ride_auto_close_audit
  FOR SELECT
  TO authenticated
  USING (
    company_id = public.get_user_company_id(auth.uid())
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

-- Append-only guard (like chiron_api_calls) — service_role bypasses RLS but the
-- trigger fires on UPDATE/DELETE regardless of role, guaranteeing immutability.
CREATE OR REPLACE FUNCTION public.prevent_ride_auto_close_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ride_auto_close_audit is append-only (audit log) — % not allowed', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_ride_auto_close_audit_no_update ON public.ride_auto_close_audit;
CREATE TRIGGER trg_ride_auto_close_audit_no_update
  BEFORE UPDATE ON public.ride_auto_close_audit
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ride_auto_close_audit_mutation();

DROP TRIGGER IF EXISTS trg_ride_auto_close_audit_no_delete ON public.ride_auto_close_audit;
CREATE TRIGGER trg_ride_auto_close_audit_no_delete
  BEFORE DELETE ON public.ride_auto_close_audit
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ride_auto_close_audit_mutation();
