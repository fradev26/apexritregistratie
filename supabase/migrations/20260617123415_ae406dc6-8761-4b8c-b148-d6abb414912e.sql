-- Sprint 4 — Lifecycle resilience
-- 1) Escalatie-state voor api-broken alerts (server-side cron)
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS last_api_alert_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_api_alert_level smallint NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.companies.last_api_alert_sent_at IS
  'Sprint 4 — wanneer de laatste api-broken alert mail werd verstuurd (server-side cron).';
COMMENT ON COLUMN public.companies.last_api_alert_level IS
  'Sprint 4 — escalatieniveau: 0=geen, 1=eerste waarschuwing, 2=support-escalatie >72u.';

-- 2) Idempotency: voorkom dubbele activations met dezelfde invoice
CREATE UNIQUE INDEX IF NOT EXISTS subscription_activations_unique_invoice
  ON public.subscription_activations(company_id, invoice_id)
  WHERE invoice_id IS NOT NULL;

-- 3) get_lifecycle_state uitbreiden zodat UI activation_source + next-invoice info kan tonen
CREATE OR REPLACE FUNCTION public.get_lifecycle_state(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  c RECORD;
  v_source text;
BEGIN
  SELECT lifecycle_state, api_health, payment_status, billing_blocker_reason,
         billing_activated_at, is_internal, current_period_end, billing_cycle,
         billing_plan_name, billing_vehicle_count, billing_mrr
  INTO c
  FROM companies WHERE id = p_company_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('lifecycle_state', null);
  END IF;

  SELECT source INTO v_source
  FROM subscription_activations
  WHERE company_id = p_company_id
  ORDER BY activated_at DESC NULLS LAST
  LIMIT 1;

  RETURN jsonb_build_object(
    'lifecycle_state', c.lifecycle_state,
    'api_health', c.api_health,
    'payment_status', c.payment_status,
    'billing_blocker_reason', c.billing_blocker_reason,
    'billing_activated_at', c.billing_activated_at,
    'is_internal', COALESCE(c.is_internal, false),
    'is_onboarding', c.lifecycle_state IN ('onboarding_free','onboarding_in_progress','api_not_configured','api_validating','api_configured'),
    'is_active', c.lifecycle_state = 'active_paid_subscription',
    'activation_source', v_source,
    'current_period_end', c.current_period_end,
    'billing_cycle', c.billing_cycle,
    'billing_plan_name', c.billing_plan_name,
    'billing_vehicle_count', c.billing_vehicle_count,
    'billing_mrr', c.billing_mrr
  );
END;
$function$;

-- 4) RPC voor cron: detecteer kapotte API + bepaal escalatieniveau
CREATE OR REPLACE FUNCTION public.detect_broken_api_companies()
RETURNS TABLE(
  company_id uuid,
  company_name text,
  contact_email text,
  last_success_at timestamptz,
  last_error_code text,
  last_error_at timestamptz,
  current_alert_level smallint,
  next_alert_level smallint,
  hours_since_first_alert numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH last_calls AS (
    SELECT
      c.id AS company_id,
      c.name,
      c.contact_email,
      c.last_api_alert_sent_at,
      c.last_api_alert_level,
      (SELECT MAX(cac.created_at) FROM chiron_api_calls cac
        WHERE cac.company_id = c.id AND cac.success = true) AS last_success_at,
      (SELECT cac.created_at FROM chiron_api_calls cac
        WHERE cac.company_id = c.id AND cac.success = false
        ORDER BY cac.created_at DESC LIMIT 1) AS last_error_at,
      (SELECT cac.error_code FROM chiron_api_calls cac
        WHERE cac.company_id = c.id AND cac.success = false
        ORDER BY cac.created_at DESC LIMIT 1) AS last_error_code,
      (SELECT COUNT(*) FROM chiron_api_calls cac
        WHERE cac.company_id = c.id
          AND cac.created_at > now() - interval '2 hours') AS recent_calls,
      (SELECT COUNT(*) FROM chiron_api_calls cac
        WHERE cac.company_id = c.id
          AND cac.created_at > now() - interval '2 hours'
          AND cac.success = false) AS recent_failures
    FROM companies c
    WHERE c.lifecycle_state = 'active_paid_subscription'
      AND COALESCE(c.is_internal, false) = false
  )
  SELECT
    lc.company_id,
    lc.name,
    lc.contact_email,
    lc.last_success_at,
    lc.last_error_code,
    lc.last_error_at,
    COALESCE(lc.last_api_alert_level, 0)::smallint AS current_alert_level,
    CASE
      WHEN lc.last_api_alert_sent_at IS NOT NULL
        AND lc.last_api_alert_sent_at < now() - interval '72 hours'
        AND lc.last_api_alert_level < 2 THEN 2::smallint
      WHEN lc.last_api_alert_sent_at IS NULL
        OR lc.last_api_alert_sent_at < now() - interval '24 hours' THEN
          GREATEST(COALESCE(lc.last_api_alert_level, 0), 1)::smallint
      ELSE COALESCE(lc.last_api_alert_level, 0)::smallint
    END AS next_alert_level,
    CASE WHEN lc.last_api_alert_sent_at IS NULL THEN 0
         ELSE EXTRACT(EPOCH FROM (now() - lc.last_api_alert_sent_at)) / 3600
    END AS hours_since_first_alert
  FROM last_calls lc
  WHERE lc.recent_calls >= 3
    AND lc.recent_failures = lc.recent_calls;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.detect_broken_api_companies() TO service_role;

-- 5) RPC om alert-state te updaten (idempotent vanuit edge function)
CREATE OR REPLACE FUNCTION public.mark_api_alert_sent(p_company_id uuid, p_level smallint)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  UPDATE public.companies
  SET last_api_alert_sent_at = now(),
      last_api_alert_level = p_level,
      api_health = 'broken',
      updated_at = now()
  WHERE id = p_company_id;
$function$;

GRANT EXECUTE ON FUNCTION public.mark_api_alert_sent(uuid, smallint) TO service_role;