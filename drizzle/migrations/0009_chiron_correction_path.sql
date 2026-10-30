ALTER TABLE public.rides ADD COLUMN IF NOT EXISTS driver_late_completion jsonb;
COMMENT ON COLUMN public.rides.driver_late_completion IS 'Correctievoorstel: afwijkende afronding door chauffeur nadat de aankomst al bestond (tijdstip, lat, lng, afstand_km, prijs_eur, betaalwijze, submitted_at).';

ALTER TABLE public.chiron_notifications DROP CONSTRAINT IF EXISTS chiron_notifications_kind_check;
ALTER TABLE public.chiron_notifications ADD CONSTRAINT chiron_notifications_kind_check CHECK (kind = ANY (ARRAY['pending_stale','needs_correction','rejected','failed_config','escalated','expired','missing_arrival_due','missing_arrival_open','offline_action_rejected','driver_late_completion']));

CREATE OR REPLACE FUNCTION public._complete_ride_core(r rides, _ts timestamp with time zone, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text, _contractant text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _oid uuid; _payload jsonb; _nr text := nullif(btrim(coalesce(_contractnummer,'')),''); _party text := nullif(btrim(coalesce(_contractant,'')),'');
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT id, payload INTO _oid, _payload FROM chiron_outbox WHERE company_id = r.company_id AND ritnummer = r.ritnummer AND message_type = 'aankomst';
  IF _oid IS NOT NULL THEN
    -- Identieke herhaling (offline sync) blijft een stille duplicate; wezenlijke afwijking wordt een correctievoorstel.
    IF (_ts IS NOT NULL AND (_payload->>'tijdstip') IS NOT NULL
          AND abs(extract(epoch FROM (_payload->>'tijdstip')::timestamptz - _ts)) > 120)
       OR (_afstand_km IS NOT NULL AND (_payload->>'afstand_km')::numeric IS DISTINCT FROM _afstand_km)
       OR (_prijs_eur IS NOT NULL AND (_payload->>'prijs_eur')::numeric IS DISTINCT FROM _prijs_eur) THEN
      UPDATE rides SET driver_late_completion = jsonb_build_object(
        'tijdstip', _ts, 'lat', _lat, 'lng', _lng, 'afstand_km', _afstand_km, 'prijs_eur', _prijs_eur,
        'betaalwijze', _betaalwijze, 'submitted_at', now())
      WHERE id = r.id;
      RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', true, 'already_completed', true);
    END IF;
    RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', true);
  END IF;
  IF r.ride_status NOT IN ('started','arrived') THEN
    RAISE EXCEPTION 'INVALID_STATE: rit kan niet afgerond worden vanuit %', r.ride_status;
  END IF;
  IF _prijs_eur IS NULL OR _afstand_km IS NULL THEN
    RAISE EXCEPTION 'DISTANCE_OR_PRICE_MISSING: vul afstand en prijs in';
  END IF;
  IF _prijs_eur < 0 OR _afstand_km < 0 THEN RAISE EXCEPTION 'INVALID_VALUE: prijs en afstand mogen niet negatief zijn'; END IF;
  IF _lat IS NULL OR _lng IS NULL OR (_lat = 0 AND _lng = 0) THEN
    RAISE EXCEPTION 'END_LOCATION_MISSING: eindlocatie ontbreekt';
  END IF;
  IF r.start_time IS NOT NULL AND _ts < r.start_time THEN
    RAISE EXCEPTION 'INVALID_TIME: aankomst ligt vóór vertrek';
  END IF;
  IF _prijs_eur = 0 THEN
    SELECT c.nr, c.party INTO _nr, _party FROM public._chiron_check_zero_price_contract(r, _nr, _party) c;
  END IF;
  UPDATE rides SET ride_status = 'completed', end_time = _ts, completed_at = _ts,
    end_lat = _lat, end_lng = _lng, afstand_km = _afstand_km, kostprijs_eur = _prijs_eur,
    price_eur = _prijs_eur, payment_method = coalesce(nullif(_betaalwijze,'')::payment_method, payment_method),
    contractnummer = _nr, contractant = _party, chiron_status = 'aankomst',
    chiron_open_issue = NULL, chiron_issue_deadline = NULL, chiron_issue_detail = NULL
  WHERE id = r.id;
  INSERT INTO chiron_outbox (company_id, ride_id, ritnummer, message_type, payload, broncreatiedatum)
  VALUES (r.company_id, r.id, r.ritnummer, 'aankomst',
    jsonb_build_object('tijdstip', _ts, 'lat', _lat, 'lng', _lng, 'afstand_km', _afstand_km,
      'prijs_eur', _prijs_eur, 'betaalwijze', _betaalwijze, 'contractnummer', _nr, 'contractant', _party), _ts)
  RETURNING id INTO _oid;
  RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', false);
END $function$;

CREATE OR REPLACE FUNCTION public.correct_and_resend_outbox(_id uuid, _fields jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o chiron_outbox; r rides; _uid uuid := auth.uid(); _clean jsonb; _ts timestamptz;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO o FROM chiron_outbox WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = o.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF o.state IN ('sending','expired') THEN
    RAISE EXCEPTION 'INVALID_STATE: bericht in toestand % kan niet gecorrigeerd worden', o.state;
  END IF;
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) INTO _clean
    FROM jsonb_each(coalesce(_fields,'{}'::jsonb))
    WHERE key IN ('tijdstip','lat','lng','afstand_km','prijs_eur','betaalwijze','contractnummer','contractant')
      AND (o.message_type = 'aankomst' OR key IN ('tijdstip','lat','lng'));
  IF o.ride_id IS NOT NULL THEN
    SELECT * INTO r FROM rides WHERE id = o.ride_id FOR UPDATE;
  END IF;
  IF _clean ? 'tijdstip' THEN
    BEGIN
      _ts := (_clean->>'tijdstip')::timestamptz;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'INVALID_TIME';
    END;
    IF _ts IS NULL OR _ts > now() THEN RAISE EXCEPTION 'INVALID_TIME'; END IF;
    IF o.message_type = 'aankomst' AND (r.start_time IS NULL OR _ts <= r.start_time) THEN RAISE EXCEPTION 'INVALID_TIME'; END IF;
    IF o.message_type = 'vertrek' AND r.end_time IS NOT NULL AND _ts >= r.end_time THEN RAISE EXCEPTION 'INVALID_TIME'; END IF;
  END IF;
  UPDATE chiron_outbox SET
    payload = payload || _clean, request_body = NULL, state = 'pending', attempts = 0,
    next_attempt_at = now(), locked_at = NULL, escalated_at = NULL,
    correction_log = correction_log || jsonb_build_array(jsonb_build_object(
      'at', now(), 'by', _uid, 'previous_state', o.state, 'previous_codes', o.last_error_codes, 'fields', _clean))
  WHERE id = _id;
  IF o.ride_id IS NOT NULL THEN
    IF o.message_type = 'aankomst' THEN
      UPDATE rides SET
        end_time = CASE WHEN _clean ? 'tijdstip' THEN _ts ELSE end_time END,
        completed_at = CASE WHEN _clean ? 'tijdstip' THEN _ts ELSE completed_at END,
        end_lat = CASE WHEN _clean ? 'lat' THEN (_clean->>'lat')::double precision ELSE end_lat END,
        end_lng = CASE WHEN _clean ? 'lng' THEN (_clean->>'lng')::double precision ELSE end_lng END,
        afstand_km = CASE WHEN _clean ? 'afstand_km' THEN (_clean->>'afstand_km')::numeric ELSE afstand_km END,
        kostprijs_eur = CASE WHEN _clean ? 'prijs_eur' THEN (_clean->>'prijs_eur')::numeric ELSE kostprijs_eur END,
        price_eur = CASE WHEN _clean ? 'prijs_eur' THEN (_clean->>'prijs_eur')::numeric ELSE price_eur END,
        payment_method = CASE WHEN _clean ? 'betaalwijze' THEN coalesce(nullif(_clean->>'betaalwijze','')::payment_method, payment_method) ELSE payment_method END,
        contractnummer = CASE WHEN _clean ? 'contractnummer' THEN nullif(btrim(coalesce(_clean->>'contractnummer','')),'') ELSE contractnummer END,
        contractant = CASE WHEN _clean ? 'contractant' THEN nullif(btrim(coalesce(_clean->>'contractant','')),'') ELSE contractant END,
        driver_late_completion = NULL,
        is_error = false, manager_note = NULL
      WHERE id = o.ride_id;
    ELSE
      UPDATE rides SET
        start_time = CASE WHEN _clean ? 'tijdstip' THEN _ts ELSE start_time END,
        start_lat = CASE WHEN _clean ? 'lat' THEN (_clean->>'lat')::double precision ELSE start_lat END,
        start_lng = CASE WHEN _clean ? 'lng' THEN (_clean->>'lng')::double precision ELSE start_lng END,
        is_error = false, manager_note = NULL
      WHERE id = o.ride_id;
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $function$;

CREATE OR REPLACE FUNCTION public.assert_billing_complete(_company_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v RECORD;
  missing text[] := ARRAY[]::text[];
BEGIN
  IF NOT public._can_manage_company(_company_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v FROM public.v_company_billing WHERE company_id = _company_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'missing', ARRAY['company']);
  END IF;
  IF COALESCE(v.company_name,'') = '' THEN missing := array_append(missing, 'company_name'); END IF;
  IF COALESCE(v.vat_number,'') = '' THEN missing := array_append(missing, 'vat_number'); END IF;
  IF COALESCE(v.address_line1,'') IN ('','-') THEN missing := array_append(missing, 'address_line1'); END IF;
  IF COALESCE(v.postal_code,'') IN ('','-') THEN missing := array_append(missing, 'postal_code'); END IF;
  IF COALESCE(v.city,'') IN ('','-') THEN missing := array_append(missing, 'city'); END IF;
  IF COALESCE(v.country,'') = '' THEN missing := array_append(missing, 'country'); END IF;
  IF COALESCE(v.billing_email,'') = '' THEN missing := array_append(missing, 'billing_email'); END IF;
  IF COALESCE(v.peppol_scheme_id,'') = '' THEN missing := array_append(missing, 'peppol_scheme_id'); END IF;
  IF COALESCE(v.peppol_endpoint_id,'') = '' THEN missing := array_append(missing, 'peppol_endpoint_id'); END IF;
  RETURN jsonb_build_object(
    'ok', array_length(missing,1) IS NULL, 'missing', missing,
    'company_name', v.company_name, 'vat_number', v.vat_number, 'billing_email', v.billing_email,
    'address_line1', v.address_line1, 'address_line2', v.address_line2, 'postal_code', v.postal_code,
    'city', v.city, 'country', v.country,
    'peppol_scheme_id', v.peppol_scheme_id, 'peppol_endpoint_id', v.peppol_endpoint_id);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.assert_billing_complete(uuid) FROM anon, PUBLIC;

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
    UNION ALL
    SELECT r.company_id, 'driver_late_completion', r.id::text || ':' || (r.driver_late_completion->>'submitted_at'),
      r.ritnummer, 'aankomst', NULL, 'Chauffeur rondde de rit later af met andere gegevens', NULL
    FROM rides r
    WHERE r.driver_late_completion IS NOT NULL
  )
  SELECT i.company_id, c.name, c.contact_email, i.kind, i.item_key, i.ritnummer, i.message_type,
    i.last_error_codes, i.last_error_message, i.deadline,
    (SELECT max(n.created_at) FROM chiron_notifications n WHERE n.company_id = i.company_id)
  FROM items i JOIN companies c ON c.id = i.company_id AND NOT c.is_demo
  WHERE i.kind IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM chiron_notifications n WHERE n.kind = i.kind AND n.item_key = i.item_key);
$function$;