-- lovable-cron-fallback-reviewed: owner explicitly requested a 1-minute safety net for push jobs stuck after a pg_net failure
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.companies.is_demo IS 'Demo company (Apple review): never contacts Chiron, excluded from billing, mails, stats and alerts. Only platform_admin/service role may change it.';

CREATE OR REPLACE FUNCTION public.guard_company_protected_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  protected text[] := ARRAY[
    'payment_status','requires_payment_method','subscription_status','subscription_source',
    'trial_ends_at','current_period_end','cancel_at_period_end','last_stripe_sync_at',
    'lifecycle_state','manual_plan_id','manual_vehicle_count','manual_starts_at','manual_ends_at',
    'manual_status','manual_granted_by','manual_reason','is_internal',
    'admin_verification_status','admin_notes',
    'stripe_customer_id','stripe_subscription_id',
    'billing_plan_name','billing_vehicle_count','billing_price_per_unit','billing_mrr',
    'billing_activated_at','billing_blocker_reason','billing_email','billing_cycle',
    'vat_number','peppol_participant_id','vat_validated_at','vat_valid',
    'status','kbo_number','selected_plan_id','plan_selected_at',
    'sepa_mandate_ref_prefix','sepa_mandate_ref_counter',
    'api_health','activation_attempted_at',
    'last_api_alert_sent_at','last_api_alert_level',
    'onboarding_reminder_sent_at','reminder_stage','reminder_last_sent_at',
    'vehicles_setup_complete','drivers_setup_complete','assignments_setup_complete',
    'booking_slug','is_demo','permit_documents_submitted_at','id','created_at'
  ];
  col text;
  n jsonb := to_jsonb(NEW);
  o jsonb := to_jsonb(OLD);
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN
    RETURN NEW;
  END IF;
  FOREACH col IN ARRAY protected LOOP
    IF (n -> col) IS DISTINCT FROM (o -> col) THEN
      RAISE EXCEPTION 'apex_company_field_guard: %', col USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public._chiron_ride_gate(_ride rides, _is_start boolean, _skip_payment boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c record; _uid uuid := auth.uid(); _ok boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED: niet ingelogd'; END IF;
  _ok := public.has_role(_uid, 'platform_admin')
      OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = _ride.company_id)
      OR EXISTS (SELECT 1 FROM drivers d WHERE d.user_id = _uid AND d.company_id = _ride.company_id
                 AND (_ride.driver_id IS NULL OR d.id = _ride.driver_id));
  IF NOT _ok THEN RAISE EXCEPTION 'FORBIDDEN: geen toegang tot deze rit'; END IF;
  IF NOT _is_start THEN RETURN; END IF;
  SELECT payment_status, requires_payment_method, exploitatievergunning_nummer, is_demo INTO c
    FROM companies WHERE id = _ride.company_id;
  IF NOT _skip_payment AND c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN ('past_due','failed') THEN
    RAISE EXCEPTION 'PAYMENT_OVERDUE: Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.';
  END IF;
  IF c.exploitatievergunning_nummer IS NULL OR btrim(c.exploitatievergunning_nummer) = '' THEN
    RAISE EXCEPTION 'MISSING_EXPLOITATIE: Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen.';
  END IF;
  IF COALESCE(c.is_demo, false) THEN RETURN; END IF; -- demo: Chiron is simulated
  IF NOT EXISTS (SELECT 1 FROM company_api_credentials WHERE company_id = _ride.company_id
                 AND provider = 'chiron' AND is_active AND environment = 'production') THEN
    RAISE EXCEPTION 'NO_PRODUCTION_CONNECTION: Uw bedrijf heeft geen actieve Chiron-productiekoppeling.';
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.get_admin_stats()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result JSON;
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  SELECT json_build_object(
    'registrations_24h', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '24 hours'),
    'registrations_7d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '7 days'),
    'registrations_30d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '30 days'),
    'registrations_prev_7d', (SELECT COUNT(*) FROM company_registrations WHERE created_at > now() - interval '14 days' AND created_at <= now() - interval '7 days'),
    'pending_registrations', (SELECT COUNT(*) FROM company_registrations WHERE status = 'pending'),
    'total_companies', (SELECT COUNT(*) FROM companies WHERE NOT is_demo),
    'active_companies', (SELECT COUNT(*) FROM companies WHERE status = 'active' AND NOT is_demo),
    'companies_with_api', (SELECT COUNT(DISTINCT c.id) FROM companies c INNER JOIN company_api_credentials api ON api.company_id = c.id WHERE api.is_active = true AND api.provider = 'chiron' AND NOT c.is_demo),
    'companies_with_plan', (SELECT COUNT(*) FROM companies WHERE selected_plan_id IS NOT NULL AND NOT is_demo),
    'companies_onboarding_complete', (SELECT COUNT(*) FROM companies WHERE onboarding_completed_at IS NOT NULL AND NOT is_demo),
    'total_vehicles', (SELECT COUNT(*) FROM vehicles WHERE company_id NOT IN (SELECT id FROM companies WHERE is_demo)),
    'total_drivers', (SELECT COUNT(*) FROM drivers WHERE company_id NOT IN (SELECT id FROM companies WHERE is_demo)),
    'total_rides', (SELECT COUNT(*) FROM rides WHERE company_id NOT IN (SELECT id FROM companies WHERE is_demo)),
    'rides_24h', (SELECT COUNT(*) FROM rides WHERE created_at > now() - interval '24 hours' AND company_id NOT IN (SELECT id FROM companies WHERE is_demo)),
    'rides_7d', (SELECT COUNT(*) FROM rides WHERE created_at > now() - interval '7 days' AND company_id NOT IN (SELECT id FROM companies WHERE is_demo)),
    'avg_activation_days', (
      SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (onboarding_completed_at - created_at)) / 86400), 0)
      FROM companies WHERE onboarding_completed_at IS NOT NULL AND NOT is_demo
    )
  ) INTO result;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_admin_chiron_compliance()
 RETURNS TABLE(company_id uuid, company_name text, rides_total bigint, sent bigint, sent_with_warnings bigint, to_correct bigint, expired bigint, open_departures bigint, pending bigint, last_success_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.name,
    (SELECT count(DISTINCT o.ritnummer) FROM chiron_outbox o WHERE o.company_id = c.id),
    (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state = 'sent'),
    (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state = 'sent_with_warnings'),
    (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state IN ('needs_correction','rejected','failed_config')),
    (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state = 'expired'),
    (SELECT count(*) FROM rides r WHERE r.company_id = c.id AND r.chiron_open_issue = 'open_departure_cancelled'),
    (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state IN ('pending','sending')),
    (SELECT max(o.sent_at) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state IN ('sent','sent_with_warnings'))
  FROM companies c
  WHERE NOT c.is_demo AND (EXISTS (SELECT 1 FROM chiron_outbox o WHERE o.company_id = c.id)
     OR EXISTS (SELECT 1 FROM rides r WHERE r.company_id = c.id AND r.chiron_open_issue IS NOT NULL))
  ORDER BY c.name;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_chiron_notification_candidates()
 RETURNS TABLE(company_id uuid, company_name text, contact_email text, kind text, item_key text, ritnummer text, message_type text, error_codes text[], error_message text, deadline timestamp with time zone, last_batch_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH items AS (
    SELECT o.company_id,
      CASE
        WHEN o.state = 'expired' THEN 'expired'
        WHEN o.escalated_at IS NOT NULL AND o.state IN ('pending','failed_config','needs_correction','rejected') THEN 'escalated'
        WHEN o.state = 'failed_config' THEN 'failed_config'
        WHEN o.state = 'needs_correction' THEN 'needs_correction'
        WHEN o.state = 'rejected' THEN 'rejected'
        WHEN o.state = 'pending' AND o.created_at < now() - interval '15 minutes' THEN 'pending_stale'
      END AS kind,
      o.id::text || ':' || COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(o.correction_log)='array' THEN o.correction_log END), 0)::text AS item_key,
      o.ritnummer, o.message_type, o.last_error_codes, o.last_error_message, NULL::timestamptz AS deadline
    FROM chiron_outbox o
    WHERE o.state IN ('expired','failed_config','needs_correction','rejected','pending')
    UNION ALL
    SELECT r.company_id, 'missing_arrival_due', r.id::text || ':' || r.chiron_issue_deadline::text,
      r.ritnummer, 'aankomst', NULL, r.chiron_issue_detail, r.chiron_issue_deadline
    FROM rides r
    WHERE r.chiron_open_issue = 'missing_arrival'
      AND r.chiron_issue_deadline > now() AND r.chiron_issue_deadline <= now() + interval '24 hours'
    UNION ALL
    SELECT r.company_id, 'offline_action_rejected', r.id::text || ':' || r.chiron_issue_deadline::text,
      r.ritnummer, NULL, NULL, r.chiron_issue_detail, r.chiron_issue_deadline
    FROM rides r
    WHERE r.chiron_open_issue = 'offline_action_rejected'
  )
  SELECT i.company_id, c.name, c.contact_email, i.kind, i.item_key, i.ritnummer, i.message_type,
    i.last_error_codes, i.last_error_message, i.deadline,
    (SELECT max(n.created_at) FROM chiron_notifications n WHERE n.company_id = i.company_id)
  FROM items i JOIN companies c ON c.id = i.company_id AND NOT c.is_demo
  WHERE i.kind IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM chiron_notifications n WHERE n.kind = i.kind AND n.item_key = i.item_key);
$function$;

CREATE OR REPLACE FUNCTION public.retry_driver_push_jobs()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions' AS $$
DECLARE j record;
BEGIN
  UPDATE public.driver_push_queue SET status='skipped', detail='expired', processed_at=now()
   WHERE status='pending' AND created_at < now() - interval '15 minutes';
  FOR j IN SELECT id FROM public.driver_push_queue
            WHERE status='pending' AND created_at < now() - interval '2 minutes'
            ORDER BY created_at LIMIT 50 LOOP
    PERFORM net.http_post(
      url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/send-driver-push',
      headers := jsonb_build_object('Content-Type','application/json'),
      body := jsonb_build_object('job_id', j.id));
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.retry_driver_push_jobs() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('driver-push-retry', '* * * * *', $c$ SELECT public.retry_driver_push_jobs(); $c$);