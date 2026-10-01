
-- ===================== FASE 5 =====================
CREATE TABLE public.chiron_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('pending_stale','needs_correction','rejected','failed_config','escalated','expired','missing_arrival_due')),
  item_key text NOT NULL,
  batch_key text NOT NULL,
  recipients text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, item_key)
);
CREATE INDEX chiron_notifications_company_created ON public.chiron_notifications(company_id, created_at DESC);
GRANT SELECT ON public.chiron_notifications TO authenticated;
GRANT ALL ON public.chiron_notifications TO service_role;
ALTER TABLE public.chiron_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read chiron notifications" ON public.chiron_notifications
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'platform_admin'));

-- Kandidaten voor meldingen (nog niet gemeld). Enkel service role.
CREATE OR REPLACE FUNCTION public.get_chiron_notification_candidates()
RETURNS TABLE(company_id uuid, company_name text, contact_email text, kind text, item_key text,
  ritnummer text, message_type text, error_codes text[], error_message text, deadline timestamptz, last_batch_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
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
  )
  SELECT i.company_id, c.name, c.contact_email, i.kind, i.item_key, i.ritnummer, i.message_type,
    i.last_error_codes, i.last_error_message, i.deadline,
    (SELECT max(n.created_at) FROM chiron_notifications n WHERE n.company_id = i.company_id)
  FROM items i JOIN companies c ON c.id = i.company_id
  WHERE i.kind IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM chiron_notifications n WHERE n.kind = i.kind AND n.item_key = i.item_key);
$$;
REVOKE ALL ON FUNCTION public.get_chiron_notification_candidates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_chiron_notification_candidates() TO service_role;

-- 5.3: API-health op basis van de outbox (vervangt chiron_api_calls; oude versie las ook een niet-bestaande kolom error_code).
CREATE OR REPLACE FUNCTION public.detect_broken_api_companies()
RETURNS TABLE(company_id uuid, company_name text, contact_email text, last_success_at timestamptz, last_error_code text,
  last_error_at timestamptz, current_alert_level smallint, next_alert_level smallint, hours_since_first_alert numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH s AS (
    SELECT c.id, c.name, c.contact_email, c.last_api_alert_sent_at, c.last_api_alert_level,
      (SELECT max(o.sent_at) FROM chiron_outbox o WHERE o.company_id = c.id AND o.state IN ('sent','sent_with_warnings')) AS last_ok,
      (SELECT o.updated_at FROM chiron_outbox o WHERE o.company_id = c.id
         AND (o.state IN ('failed_config','rejected') OR (o.state = 'pending' AND o.attempts >= 3))
         ORDER BY o.updated_at DESC LIMIT 1) AS last_err_at,
      (SELECT COALESCE(o.last_error_codes[1], o.state) FROM chiron_outbox o WHERE o.company_id = c.id
         AND (o.state IN ('failed_config','rejected') OR (o.state = 'pending' AND o.attempts >= 3))
         ORDER BY o.updated_at DESC LIMIT 1) AS last_err_code,
      (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.updated_at > now() - interval '2 hours'
         AND o.attempts > 0 AND o.state NOT IN ('sending','cancelled')) AS recent,
      (SELECT count(*) FROM chiron_outbox o WHERE o.company_id = c.id AND o.updated_at > now() - interval '2 hours'
         AND (o.state IN ('failed_config','rejected') OR (o.state = 'pending' AND o.attempts >= 3))) AS recent_fail
    FROM companies c
    WHERE c.lifecycle_state = 'active_paid_subscription' AND COALESCE(c.is_internal, false) = false
  )
  SELECT s.id, s.name, s.contact_email, s.last_ok, s.last_err_code, s.last_err_at,
    COALESCE(s.last_api_alert_level, 0)::smallint,
    CASE
      WHEN s.last_api_alert_sent_at IS NOT NULL AND s.last_api_alert_sent_at < now() - interval '72 hours'
        AND s.last_api_alert_level < 2 THEN 2::smallint
      WHEN s.last_api_alert_sent_at IS NULL OR s.last_api_alert_sent_at < now() - interval '24 hours'
        THEN GREATEST(COALESCE(s.last_api_alert_level, 0), 1)::smallint
      ELSE COALESCE(s.last_api_alert_level, 0)::smallint
    END,
    CASE WHEN s.last_api_alert_sent_at IS NULL THEN 0
         ELSE EXTRACT(EPOCH FROM (now() - s.last_api_alert_sent_at)) / 3600 END
  FROM s
  WHERE s.recent >= 3 AND s.recent_fail = s.recent;
END;
$$;

-- 5.2: nalevingsoverzicht per bedrijf, enkel platform_admin.
CREATE OR REPLACE FUNCTION public.get_admin_chiron_compliance()
RETURNS TABLE(company_id uuid, company_name text, rides_total bigint, sent bigint, sent_with_warnings bigint,
  to_correct bigint, expired bigint, open_departures bigint, pending bigint, last_success_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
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
  WHERE EXISTS (SELECT 1 FROM chiron_outbox o WHERE o.company_id = c.id)
     OR EXISTS (SELECT 1 FROM rides r WHERE r.company_id = c.id AND r.chiron_open_issue IS NOT NULL)
  ORDER BY c.name;
END;
$$;
REVOKE ALL ON FUNCTION public.get_admin_chiron_compliance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_chiron_compliance() TO authenticated;

-- ===================== FASE 6 =====================
INSERT INTO public.site_settings(key, value) VALUES ('chiron_retention_months', '24'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.chiron_api_calls ADD COLUMN IF NOT EXISTS pii_masked_at timestamptz;
ALTER TABLE public.chiron_outbox ADD COLUMN IF NOT EXISTS pii_masked_at timestamptz;

CREATE TABLE public.chiron_retention_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  retention_months integer NOT NULL,
  cutoff timestamptz NOT NULL,
  api_calls_masked integer NOT NULL DEFAULT 0,
  outbox_masked integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.chiron_retention_runs TO authenticated;
GRANT ALL ON public.chiron_retention_runs TO service_role;
ALTER TABLE public.chiron_retention_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read retention runs" ON public.chiron_retention_runs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'platform_admin'));

-- Recursief: pasnummer → 'GEMASKEERD', coördinaten → null. Rest ongewijzigd.
CREATE OR REPLACE FUNCTION public.mask_chiron_json(j jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE k text; v jsonb; r jsonb;
BEGIN
  IF j IS NULL THEN RETURN NULL; END IF;
  IF jsonb_typeof(j) = 'object' THEN
    r := '{}'::jsonb;
    FOR k, v IN SELECT * FROM jsonb_each(j) LOOP
      IF k = 'bestuurderspasnummer' THEN
        r := r || jsonb_build_object(k, CASE WHEN v IS NULL OR v = 'null'::jsonb THEN v ELSE to_jsonb('GEMASKEERD'::text) END);
      ELSIF k IN ('lengtegraad','breedtegraad','lat','lng','start_lat','start_lng','end_lat','end_lng') THEN
        r := r || jsonb_build_object(k, NULL);
      ELSE
        r := r || jsonb_build_object(k, public.mask_chiron_json(v));
      END IF;
    END LOOP;
    RETURN r;
  ELSIF jsonb_typeof(j) = 'array' THEN
    RETURN COALESCE((SELECT jsonb_agg(public.mask_chiron_json(e) ORDER BY ord) FROM jsonb_array_elements(j) WITH ORDINALITY AS t(e, ord)), '[]'::jsonb);
  END IF;
  RETURN j;
END;
$$;

-- Append-only blijft; enkel maskering (via mask_old_chiron_payloads) mag payloadkolommen wijzigen.
CREATE OR REPLACE FUNCTION public.prevent_chiron_api_calls_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND current_setting('apex.chiron_pii_masking', true) = 'on'
     AND (to_jsonb(NEW) - 'request_payload' - 'response_body' - 'pii_masked_at')
       = (to_jsonb(OLD) - 'request_payload' - 'response_body' - 'pii_masked_at')
     AND OLD.pii_masked_at IS NULL AND NEW.pii_masked_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'chiron_api_calls is append-only (audit log) — % not allowed', TG_OP;
END;
$$;

CREATE OR REPLACE FUNCTION public.mask_old_chiron_payloads()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _months integer;
  _cutoff timestamptz;
  _calls integer;
  _outbox integer;
BEGIN
  SELECT COALESCE(NULLIF(trim(both '"' from value::text), '')::integer, 24) INTO _months
    FROM site_settings WHERE key = 'chiron_retention_months';
  _months := GREATEST(COALESCE(_months, 24), 1);
  _cutoff := now() - make_interval(months => _months);

  PERFORM set_config('apex.chiron_pii_masking', 'on', true);
  UPDATE chiron_api_calls
     SET request_payload = mask_chiron_json(request_payload),
         response_body = mask_chiron_json(response_body),
         pii_masked_at = now()
   WHERE created_at < _cutoff AND pii_masked_at IS NULL;
  GET DIAGNOSTICS _calls = ROW_COUNT;
  PERFORM set_config('apex.chiron_pii_masking', 'off', true);

  UPDATE chiron_outbox
     SET payload = mask_chiron_json(payload),
         request_body = CASE WHEN request_body IS NULL THEN NULL ELSE mask_chiron_json(request_body::jsonb)::text END,
         last_response = mask_chiron_json(last_response),
         pii_masked_at = now()
   WHERE created_at < _cutoff AND pii_masked_at IS NULL AND state NOT IN ('pending','sending');
  GET DIAGNOSTICS _outbox = ROW_COUNT;

  INSERT INTO chiron_retention_runs(retention_months, cutoff, api_calls_masked, outbox_masked)
  VALUES (_months, _cutoff, _calls, _outbox);

  RETURN jsonb_build_object('retention_months', _months, 'cutoff', _cutoff, 'api_calls_masked', _calls, 'outbox_masked', _outbox);
END;
$$;
REVOKE ALL ON FUNCTION public.mask_old_chiron_payloads() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mask_old_chiron_payloads() TO service_role;

-- 6.2 RLS: chauffeurs geen leesrecht, enkel manager eigen bedrijf + platform_admin.
DROP POLICY IF EXISTS "Drivers view own company chiron api calls" ON public.chiron_api_calls;
DROP POLICY IF EXISTS "Managers view own company chiron api calls" ON public.chiron_api_calls;
CREATE POLICY "Managers view own company chiron api calls" ON public.chiron_api_calls
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'company_manager') AND company_id = public.get_user_company_id(auth.uid()));
ALTER POLICY "Admins manage all chiron api calls" ON public.chiron_api_calls TO authenticated;
ALTER POLICY "Company managers can delete their test rides" ON public.chiron_test_rides TO authenticated;
ALTER POLICY "Company managers can insert test rides" ON public.chiron_test_rides TO authenticated;
ALTER POLICY "Company managers can update their test rides" ON public.chiron_test_rides TO authenticated;
ALTER POLICY "Company managers can view their test rides" ON public.chiron_test_rides TO authenticated;
REVOKE ALL ON public.ride_chiron_status FROM anon;
REVOKE ALL ON public.chiron_api_calls FROM anon;
REVOKE ALL ON public.chiron_outbox FROM anon;
REVOKE ALL ON public.chiron_test_rides FROM anon;

-- 6.3: pasnummer onthullen, enkel platform_admin, gelogd.
CREATE OR REPLACE FUNCTION public.reveal_driver_pass_number(_driver_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pas text; _company uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  SELECT bestuurderspasnummer, company_id INTO _pas, _company FROM drivers WHERE id = _driver_id;
  INSERT INTO admin_activity_log(admin_user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'reveal_driver_pass_number', 'driver', _driver_id, jsonb_build_object('company_id', _company));
  RETURN _pas;
END;
$$;
REVOKE ALL ON FUNCTION public.reveal_driver_pass_number(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reveal_driver_pass_number(uuid) TO authenticated;
