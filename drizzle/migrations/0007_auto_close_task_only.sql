ALTER TABLE public.driver_push_queue ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'ride_assigned';
ALTER TABLE public.driver_push_queue ADD CONSTRAINT driver_push_queue_kind_check CHECK (kind IN ('ride_assigned','ride_open'));

ALTER TABLE public.chiron_notifications DROP CONSTRAINT IF EXISTS chiron_notifications_kind_check;
ALTER TABLE public.chiron_notifications ADD CONSTRAINT chiron_notifications_kind_check CHECK (kind = ANY (ARRAY['pending_stale','needs_correction','rejected','failed_config','escalated','expired','missing_arrival_due','missing_arrival_open','offline_action_rejected']));

CREATE OR REPLACE FUNCTION public.auto_complete_ride(_ride_id uuid, _reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE r rides; _deadline timestamptz; _job uuid;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND OR r.ride_status NOT IN ('started','arrived') OR r.auto_close_reason IS NOT NULL THEN
    RETURN jsonb_build_object('result','skipped');
  END IF;
  -- Nooit een aankomst naar Chiron: enkel een taak voor de manager. Rit blijft open.
  _deadline := coalesce(r.start_time, now()) + interval '5 days';
  UPDATE rides SET auto_close_reason = _reason, auto_closed_at = now(),
    chiron_open_issue = 'missing_arrival',
    chiron_issue_deadline = _deadline,
    chiron_issue_detail = 'Automatisch gedetecteerd: rit zonder aankomst',
    is_error = true,
    manager_note = 'Rit zonder aankomst — vul prijs en eindpunt aan vóór ' ||
      to_char(_deadline AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI')
  WHERE id = r.id;
  IF r.driver_id IS NOT NULL AND EXISTS (SELECT 1 FROM driver_push_tokens WHERE driver_id = r.driver_id) THEN
    INSERT INTO driver_push_queue(ride_id, driver_id, kind) VALUES (r.id, r.driver_id, 'ride_open') RETURNING id INTO _job;
  END IF;
  RETURN jsonb_build_object('result','task','push_job_id', _job);
END $function$;

CREATE OR REPLACE FUNCTION public.complete_ride(_ride_id uuid, _ts timestamp with time zone, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text DEFAULT NULL::text, _contractant text DEFAULT NULL::text, _offline boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE r rides; _res jsonb;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  PERFORM public._chiron_ride_gate(r, false);
  _res := public._complete_ride_core(r, _ts, _lat, _lng, _afstand_km, _prijs_eur, _betaalwijze, _contractnummer, _contractant);
  -- Open taak "rit zonder aankomst" van de auto-close is opgelost door het afronden.
  IF r.auto_close_reason IS NOT NULL AND r.chiron_open_issue = 'missing_arrival' AND NOT coalesce((_res->>'duplicate')::boolean, false) THEN
    UPDATE rides SET is_error = false, manager_note = NULL WHERE id = r.id;
  END IF;
  RETURN _res;
END $function$;

CREATE OR REPLACE FUNCTION public.get_chiron_notification_candidates()
 RETURNS TABLE(company_id uuid, company_name text, contact_email text, kind text, item_key text, ritnummer text, message_type text, error_codes text[], error_message text, deadline timestamp with time zone, last_batch_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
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
    SELECT r.company_id, 'missing_arrival_open', r.id::text || ':' || r.auto_closed_at::text,
      r.ritnummer, 'aankomst', NULL, r.chiron_issue_detail, r.chiron_issue_deadline
    FROM rides r
    WHERE r.chiron_open_issue = 'missing_arrival' AND r.auto_closed_at IS NOT NULL
      AND r.ride_status IN ('started','arrived') AND r.chiron_issue_deadline > now()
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