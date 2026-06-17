
-- 1. TABLE
CREATE TABLE public.proactive_interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  trigger_type text NOT NULL CHECK (trigger_type IN ('chiron_error_burst','onboarding_idle','no_rides_after_first','subscription_view_loop')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','dismissed')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_note text,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proactive_interventions_status ON public.proactive_interventions(status, severity, created_at DESC);
CREATE INDEX idx_proactive_interventions_company ON public.proactive_interventions(company_id, trigger_type, status);

-- 2. GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.proactive_interventions TO authenticated;
GRANT ALL ON public.proactive_interventions TO service_role;

-- 3. RLS
ALTER TABLE public.proactive_interventions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view interventions"
  ON public.proactive_interventions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins manage interventions"
  ON public.proactive_interventions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins insert interventions"
  ON public.proactive_interventions FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'platform_admin'));

CREATE TRIGGER trg_proactive_interventions_updated
  BEFORE UPDATE ON public.proactive_interventions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. DETECTION RPC
CREATE OR REPLACE FUNCTION public.detect_stuck_users()
RETURNS TABLE(inserted_count int, trigger_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted int;
BEGIN
  -- a) 3+ Chiron-fouten in 24u
  WITH bursts AS (
    SELECT c.company_id, COUNT(*) AS err_count,
           array_agg(DISTINCT unnest_codes ORDER BY unnest_codes) FILTER (WHERE unnest_codes IS NOT NULL) AS codes
    FROM public.chiron_api_calls c
    LEFT JOIN LATERAL unnest(c.error_codes) AS unnest_codes ON true
    WHERE c.created_at > now() - interval '24 hours'
      AND c.success = false
      AND c.company_id IS NOT NULL
    GROUP BY c.company_id
    HAVING COUNT(*) >= 3
  ),
  ins AS (
    INSERT INTO public.proactive_interventions (company_id, trigger_type, severity, payload)
    SELECT b.company_id, 'chiron_error_burst', 'high',
           jsonb_build_object('error_count', b.err_count, 'codes', b.codes, 'window', '24h')
    FROM bursts b
    WHERE NOT EXISTS (
      SELECT 1 FROM public.proactive_interventions pi
      WHERE pi.company_id = b.company_id
        AND pi.trigger_type = 'chiron_error_burst'
        AND pi.status IN ('open','in_progress')
    )
    RETURNING 1
  )
  SELECT COUNT(*)::int INTO v_inserted FROM ins;
  inserted_count := v_inserted; trigger_type := 'chiron_error_burst'; RETURN NEXT;

  -- b) Onboarding stagneert ≥ 48u
  WITH idle AS (
    SELECT co.id AS company_id, co.onboarding_step, co.updated_at
    FROM public.companies co
    WHERE co.onboarding_completed_at IS NULL
      AND co.onboarding_step IS NOT NULL
      AND co.onboarding_step < 4
      AND co.updated_at < now() - interval '48 hours'
      AND co.created_at > now() - interval '30 days'
  ),
  ins2 AS (
    INSERT INTO public.proactive_interventions (company_id, trigger_type, severity, payload)
    SELECT i.company_id, 'onboarding_idle', 'medium',
           jsonb_build_object('step', i.onboarding_step, 'idle_since', i.updated_at)
    FROM idle i
    WHERE NOT EXISTS (
      SELECT 1 FROM public.proactive_interventions pi
      WHERE pi.company_id = i.company_id
        AND pi.trigger_type = 'onboarding_idle'
        AND pi.status IN ('open','in_progress')
    )
    RETURNING 1
  )
  SELECT COUNT(*)::int INTO v_inserted FROM ins2;
  inserted_count := v_inserted; trigger_type := 'onboarding_idle'; RETURN NEXT;

  -- c) Geen ritten 7d na eerste rit (klant is actief geweest maar gestopt)
  WITH dormant AS (
    SELECT r.company_id, MAX(r.created_at) AS last_ride, COUNT(*) AS total_rides
    FROM public.rides r
    WHERE r.company_id IS NOT NULL
    GROUP BY r.company_id
    HAVING MAX(r.created_at) < now() - interval '7 days'
       AND MIN(r.created_at) < now() - interval '14 days'
       AND COUNT(*) >= 1
  ),
  ins3 AS (
    INSERT INTO public.proactive_interventions (company_id, trigger_type, severity, payload)
    SELECT d.company_id, 'no_rides_after_first', 'medium',
           jsonb_build_object('last_ride', d.last_ride, 'total_rides', d.total_rides)
    FROM dormant d
    WHERE NOT EXISTS (
      SELECT 1 FROM public.proactive_interventions pi
      WHERE pi.company_id = d.company_id
        AND pi.trigger_type = 'no_rides_after_first'
        AND pi.status IN ('open','in_progress')
        AND pi.created_at > now() - interval '14 days'
    )
    RETURNING 1
  )
  SELECT COUNT(*)::int INTO v_inserted FROM ins3;
  inserted_count := v_inserted; trigger_type := 'no_rides_after_first'; RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.detect_stuck_users() TO authenticated, service_role;

-- 5. RESOLVE RPC
CREATE OR REPLACE FUNCTION public.resolve_intervention(
  _id uuid,
  _status text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'Only platform admins can resolve interventions';
  END IF;
  IF _status NOT IN ('open','in_progress','resolved','dismissed') THEN
    RAISE EXCEPTION 'Invalid status: %', _status;
  END IF;

  UPDATE public.proactive_interventions
  SET status = _status,
      resolution_note = COALESCE(_note, resolution_note),
      resolved_at = CASE WHEN _status IN ('resolved','dismissed') THEN now() ELSE NULL END,
      resolved_by = CASE WHEN _status IN ('resolved','dismissed') THEN auth.uid() ELSE NULL END,
      assigned_to = CASE WHEN _status = 'in_progress' AND assigned_to IS NULL THEN auth.uid() ELSE assigned_to END,
      updated_at = now()
  WHERE id = _id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_intervention(uuid, text, text) TO authenticated;
