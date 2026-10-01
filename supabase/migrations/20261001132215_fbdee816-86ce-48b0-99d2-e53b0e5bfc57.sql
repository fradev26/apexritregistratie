-- ===== A1: guard on rides =====
CREATE OR REPLACE FUNCTION public.guard_ride_protected_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF coalesce(current_setting('apex.ride_rpc', true), '') = 'on' THEN RETURN NEW; END IF;
  IF NEW.ride_status IS DISTINCT FROM OLD.ride_status AND NEW.ride_status IN ('started','completed') THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: ritstatus % kan enkel via starten/afronden in de app gezet worden', NEW.ride_status USING ERRCODE = '42501';
  END IF;
  IF ROW(NEW.chiron_status, NEW.is_error, NEW.start_time, NEW.start_lat, NEW.start_lng, NEW.end_time, NEW.end_lat, NEW.end_lng,
         NEW.completed_at, NEW.afstand_km, NEW.kostprijs_eur, NEW.auto_close_reason, NEW.auto_closed_at, NEW.chiron_retry_until,
         NEW.chiron_open_issue, NEW.chiron_issue_deadline, NEW.chiron_issue_detail)
     IS DISTINCT FROM
     ROW(OLD.chiron_status, OLD.is_error, OLD.start_time, OLD.start_lat, OLD.start_lng, OLD.end_time, OLD.end_lat, OLD.end_lng,
         OLD.completed_at, OLD.afstand_km, OLD.kostprijs_eur, OLD.auto_close_reason, OLD.auto_closed_at, OLD.chiron_retry_until,
         OLD.chiron_open_issue, OLD.chiron_issue_deadline, OLD.chiron_issue_detail) THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: Chiron- en ritregistratievelden kunnen niet rechtstreeks gewijzigd worden' USING ERRCODE = '42501';
  END IF;
  IF NEW.manager_note IS DISTINCT FROM OLD.manager_note
     AND NOT (public.has_role(_uid,'platform_admin') OR public.has_role(_uid,'company_manager')) THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: enkel managers kunnen de notitie wijzigen' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS a_guard_ride_protected_fields ON public.rides;
CREATE TRIGGER a_guard_ride_protected_fields BEFORE UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.guard_ride_protected_fields();

-- Gate with optional payment skip (offline)
DROP FUNCTION IF EXISTS public.start_ride(uuid, timestamptz, double precision, double precision);
DROP FUNCTION IF EXISTS public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text);
DROP FUNCTION IF EXISTS public._chiron_ride_gate(rides, boolean);

CREATE FUNCTION public._chiron_ride_gate(_ride rides, _is_start boolean, _skip_payment boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; _uid uuid := auth.uid(); _ok boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED: niet ingelogd'; END IF;
  _ok := public.has_role(_uid, 'platform_admin')
      OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = _ride.company_id)
      OR EXISTS (SELECT 1 FROM drivers d WHERE d.user_id = _uid AND d.company_id = _ride.company_id
                 AND (_ride.driver_id IS NULL OR d.id = _ride.driver_id));
  IF NOT _ok THEN RAISE EXCEPTION 'FORBIDDEN: geen toegang tot deze rit'; END IF;
  IF NOT _is_start THEN RETURN; END IF;
  SELECT payment_status, requires_payment_method, exploitatievergunning_nummer INTO c
    FROM companies WHERE id = _ride.company_id;
  IF NOT _skip_payment AND c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN ('past_due','failed') THEN
    RAISE EXCEPTION 'PAYMENT_OVERDUE: Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.';
  END IF;
  IF c.exploitatievergunning_nummer IS NULL OR btrim(c.exploitatievergunning_nummer) = '' THEN
    RAISE EXCEPTION 'MISSING_EXPLOITATIE: Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM company_api_credentials WHERE company_id = _ride.company_id
                 AND provider = 'chiron' AND is_active AND environment = 'production') THEN
    RAISE EXCEPTION 'NO_PRODUCTION_CONNECTION: Uw bedrijf heeft geen actieve Chiron-productiekoppeling.';
  END IF;
END $$;

CREATE FUNCTION public.start_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision, _offline boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _oid uuid; _vehicle uuid; _driver uuid; _plate text; _pass text; _skip boolean := false; _caller_driver uuid; c record;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;

  IF _offline AND _ts IS NOT NULL AND _ts < now() THEN
    SELECT payment_status, requires_payment_method INTO c FROM companies WHERE id = r.company_id;
    IF c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN ('past_due','failed') THEN
      _skip := true;
    END IF;
  END IF;
  PERFORM public._chiron_ride_gate(r, true, _skip);

  SELECT id INTO _oid FROM chiron_outbox WHERE company_id = r.company_id AND ritnummer = r.ritnummer AND message_type = 'vertrek';
  IF _oid IS NOT NULL THEN
    RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', true);
  END IF;
  IF r.ride_status NOT IN ('assigned','draft') THEN
    RAISE EXCEPTION 'INVALID_STATE: rit kan niet gestart worden vanuit %', r.ride_status;
  END IF;

  -- Tijdstip
  IF _ts IS NULL OR _ts > now() + interval '2 minutes' OR _ts < now() - interval '5 days' THEN
    RAISE EXCEPTION 'INVALID_TIME: vertrektijdstip ligt te ver in de toekomst of is ouder dan 5 dagen';
  END IF;
  -- GPS (CHIRON_EUROPE_BOUNDS: lng -31..45, lat 34..72)
  IF _lat IS NULL OR _lng IS NULL OR (_lat = 0 AND _lng = 0)
     OR _lat < 34 OR _lat > 72 OR _lng < -31 OR _lng > 45 THEN
    RAISE EXCEPTION 'INVALID_GPS: geen geldige GPS-positie';
  END IF;

  -- Chauffeur: niet-toegewezen rit krijgt de startende chauffeur
  _driver := r.driver_id;
  IF _driver IS NULL THEN
    SELECT id INTO _caller_driver FROM drivers WHERE user_id = auth.uid() AND company_id = r.company_id LIMIT 1;
    _driver := _caller_driver;
  END IF;
  SELECT btrim(bestuurderspasnummer) INTO _pass FROM drivers WHERE id = _driver;
  IF _driver IS NULL OR _pass IS NULL OR _pass = '' OR _pass !~ '^[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'MISSING_DRIVER_PASS: geen geldig bestuurderspasnummer (enkel letters en cijfers)';
  END IF;

  _vehicle := r.vehicle_id;
  IF _vehicle IS NULL THEN
    SELECT vehicle_id INTO _vehicle FROM assignments WHERE driver_id = _driver AND is_active LIMIT 1;
  END IF;
  SELECT regexp_replace(upper(coalesce(nummerplaat,'')), '[^A-Z0-9]', '', 'g') INTO _plate FROM vehicles WHERE id = _vehicle;
  IF _vehicle IS NULL OR _plate IS NULL OR _plate !~ '^[A-Z0-9]{7,}$' THEN
    RAISE EXCEPTION 'MISSING_VEHICLE: geen voertuig met geldige nummerplaat gekoppeld';
  END IF;

  IF _skip THEN
    RAISE LOG 'start_ride: offline payment check skipped for ride %', r.id;
    INSERT INTO admin_activity_log (admin_user_id, action, entity_type, entity_id, details)
    VALUES (auth.uid(), 'offline_payment_check_skipped', 'ride', r.id,
            jsonb_build_object('company_id', r.company_id, 'event_ts', _ts, 'synced_at', now(), 'kind', 'start'));
  END IF;

  IF r.ride_status = 'draft' THEN
    UPDATE rides SET ride_status = 'assigned', driver_id = _driver WHERE id = r.id;
  END IF;
  UPDATE rides SET ride_status = 'started', start_time = _ts, start_lat = _lat, start_lng = _lng,
    vehicle_id = _vehicle, driver_id = _driver, chiron_status = 'vertrek'
  WHERE id = r.id;

  INSERT INTO chiron_outbox (company_id, ride_id, ritnummer, message_type, payload, broncreatiedatum)
  VALUES (r.company_id, r.id, r.ritnummer, 'vertrek', jsonb_build_object('tijdstip', _ts, 'lat', _lat, 'lng', _lng), _ts)
  RETURNING id INTO _oid;
  RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', false);
END $$;

CREATE FUNCTION public.complete_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision,
  _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text DEFAULT NULL, _contractant text DEFAULT NULL,
  _offline boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  -- Afronden kent geen betalingscontrole; _offline wordt enkel voor symmetrie/logging aanvaard.
  PERFORM public._chiron_ride_gate(r, false);
  RETURN public._complete_ride_core(r, _ts, _lat, _lng, _afstand_km, _prijs_eur, _betaalwijze, _contractnummer, _contractant);
END $$;

GRANT EXECUTE ON FUNCTION public.start_ride(uuid, timestamptz, double precision, double precision, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text, boolean) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.start_ride(uuid, timestamptz, double precision, double precision, boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text, boolean) FROM anon;

-- Flag in the other ride-writing functions
CREATE OR REPLACE FUNCTION public._complete_ride_core(r rides, _ts timestamptz, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text, _contractant text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _oid uuid; _nr text := nullif(btrim(coalesce(_contractnummer,'')),''); _party text := nullif(btrim(coalesce(_contractant,'')),'');
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT id INTO _oid FROM chiron_outbox WHERE company_id = r.company_id AND ritnummer = r.ritnummer AND message_type = 'aankomst';
  IF _oid IS NOT NULL THEN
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
END $$;

CREATE OR REPLACE FUNCTION public.auto_complete_ride(_ride_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _price numeric; _km numeric; _lat double precision; _lng double precision; _ts timestamptz; _missing text[] := '{}'; _res jsonb;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND OR r.ride_status NOT IN ('started','arrived') OR r.auto_close_reason IS NOT NULL THEN
    RETURN jsonb_build_object('result','skipped');
  END IF;
  _price := coalesce(r.price_eur, r.kostprijs_eur);
  _km := coalesce(r.accumulated_km, r.afstand_km);
  _lat := r.last_gps_lat; _lng := r.last_gps_lng;
  _ts := coalesce(r.last_gps_at, now());
  IF _price IS NULL THEN _missing := _missing || 'prijs'; END IF;
  IF _lat IS NULL OR _lng IS NULL OR (_lat = 0 AND _lng = 0) THEN _missing := _missing || 'eindpunt'; END IF;
  IF _km IS NULL THEN _missing := _missing || 'afstand'; END IF;
  UPDATE rides SET auto_close_reason = _reason, auto_closed_at = now() WHERE id = r.id;
  SELECT * INTO r FROM rides WHERE id = _ride_id;
  IF array_length(_missing,1) IS NULL THEN
    BEGIN
      _res := public._complete_ride_core(r, _ts, _lat, _lng, _km, _price, NULL, r.contractnummer, r.contractant);
      RETURN jsonb_build_object('result','queued') || _res;
    EXCEPTION WHEN OTHERS THEN
      _missing := ARRAY[split_part(SQLERRM, ':', 1)];
    END;
  END IF;
  UPDATE rides SET chiron_open_issue = 'missing_arrival',
    chiron_issue_deadline = coalesce(r.start_time, now()) + interval '5 days',
    chiron_issue_detail = 'Ontbreekt: ' || array_to_string(_missing, ', '),
    is_error = true,
    manager_note = 'Rit zonder aankomst — vul prijs en eindpunt aan vóór ' ||
      to_char((coalesce(r.start_time, now()) + interval '5 days') AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI')
  WHERE id = r.id;
  RETURN jsonb_build_object('result','task','missing', _missing);
END $$;

CREATE OR REPLACE FUNCTION public.correct_and_resend_outbox(_id uuid, _fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o chiron_outbox; _uid uuid := auth.uid(); _clean jsonb;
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
    WHERE key IN ('lat','lng','afstand_km','prijs_eur','betaalwijze','contractnummer','contractant');
  UPDATE chiron_outbox SET
    payload = payload || _clean, request_body = NULL, state = 'pending', attempts = 0,
    next_attempt_at = now(), locked_at = NULL, escalated_at = NULL,
    correction_log = correction_log || jsonb_build_array(jsonb_build_object(
      'at', now(), 'by', _uid, 'previous_state', o.state, 'previous_codes', o.last_error_codes, 'fields', _clean))
  WHERE id = _id;
  IF o.ride_id IS NOT NULL THEN
    UPDATE rides SET is_error = false, manager_note = NULL WHERE id = o.ride_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.manager_complete_open_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric, _contractnummer text DEFAULT NULL, _contractant text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  RETURN public._complete_ride_core(r, _ts, _lat, _lng, _afstand_km, _prijs_eur, NULL, _contractnummer, _contractant);
END $$;

CREATE OR REPLACE FUNCTION public.resolve_open_departure(_ride_id uuid, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF r.chiron_open_issue IS DISTINCT FROM 'open_departure_cancelled' THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  UPDATE rides SET chiron_open_issue = NULL, chiron_issue_deadline = NULL,
    chiron_issue_detail = NULL, is_error = false,
    manager_note = 'Open vertrek afgehandeld: ' || coalesce(nullif(btrim(_note),''), '-')
  WHERE id = r.id;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Manager: notitie + foutvlag (vervangt directe update vanuit RideNoteDialog)
CREATE OR REPLACE FUNCTION public.manager_set_ride_note(_ride_id uuid, _note text, _is_error boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  PERFORM set_config('apex.ride_rpc', 'on', true);
  UPDATE rides SET manager_note = nullif(btrim(coalesce(_note,'')),''), is_error = coalesce(_is_error, false) WHERE id = r.id;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Manager: vastgelopen rit (vertrek zonder aankomst) → taak "rit zonder aankomst"
CREATE OR REPLACE FUNCTION public.manager_flag_missing_arrival(_ride_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _uid uuid := auth.uid(); _deadline timestamptz;
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF r.ride_status NOT IN ('started','arrived') THEN RAISE EXCEPTION 'INVALID_STATE: rit is niet onderweg'; END IF;
  PERFORM set_config('apex.ride_rpc', 'on', true);
  _deadline := coalesce(r.start_time, now()) + interval '5 days';
  UPDATE rides SET chiron_open_issue = 'missing_arrival', chiron_issue_deadline = _deadline,
    chiron_issue_detail = 'Door manager gemarkeerd: aankomst ontbreekt', is_error = true,
    manager_note = 'Rit zonder aankomst — vul prijs en eindpunt aan vóór ' ||
      to_char(_deadline AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI')
  WHERE id = r.id;
  RETURN jsonb_build_object('ok', true);
END $$;

-- ===== A3: offline failures =====
CREATE OR REPLACE FUNCTION public.report_offline_action_failure(_ride_id uuid, _kind text, _ts timestamptz,
  _lat double precision, _lng double precision, _error_code text, _error_message text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _deadline timestamptz;
BEGIN
  IF _kind NOT IN ('start','complete') THEN RAISE EXCEPTION 'INVALID_VALUE: onbekende actie'; END IF;
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  PERFORM public._chiron_ride_gate(r, false);
  PERFORM set_config('apex.ride_rpc', 'on', true);
  _deadline := coalesce(_ts, now()) + interval '5 days';
  UPDATE rides SET chiron_open_issue = 'offline_action_rejected', chiron_issue_deadline = _deadline, is_error = true,
    chiron_issue_detail = left(format('Offline %s (%s) geweigerd: %s %s — positie %s,%s',
      CASE _kind WHEN 'start' THEN 'vertrek' ELSE 'aankomst' END,
      to_char(_ts AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI:SS'),
      coalesce(_error_code,'-'), coalesce(_error_message,''), coalesce(_lat::text,'-'), coalesce(_lng::text,'-')), 1000)
  WHERE id = r.id;
  RETURN jsonb_build_object('ok', true, 'deadline', _deadline);
END $$;
REVOKE EXECUTE ON FUNCTION public.report_offline_action_failure(uuid, text, timestamptz, double precision, double precision, text, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.report_offline_action_failure(uuid, text, timestamptz, double precision, double precision, text, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.manager_set_ride_note(uuid, text, boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.manager_set_ride_note(uuid, text, boolean) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.manager_flag_missing_arrival(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.manager_flag_missing_arrival(uuid) TO authenticated;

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
  FROM items i JOIN companies c ON c.id = i.company_id
  WHERE i.kind IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM chiron_notifications n WHERE n.kind = i.kind AND n.item_key = i.item_key);
$function$;

-- ===== A4: archive immutable =====
REVOKE INSERT, UPDATE, DELETE ON public.chiron_test_ride_archive FROM authenticated, anon;
GRANT UPDATE (pickup_address, dropoff_address) ON public.chiron_test_ride_archive TO authenticated;
DROP POLICY IF EXISTS "Admins manage all archive" ON public.chiron_test_ride_archive;
CREATE POLICY "Admins view all archive" ON public.chiron_test_ride_archive FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'));

CREATE OR REPLACE FUNCTION public.guard_test_ride_archive()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'service_role' THEN RETURN NEW; END IF;
  IF NEW.vertrek_payload IS DISTINCT FROM OLD.vertrek_payload OR NEW.aankomst_payload IS DISTINCT FROM OLD.aankomst_payload
     OR NEW.ritnummer IS DISTINCT FROM OLD.ritnummer OR NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.vertrek_sent_at IS DISTINCT FROM OLD.vertrek_sent_at OR NEW.aankomst_sent_at IS DISTINCT FROM OLD.aankomst_sent_at THEN
    RAISE EXCEPTION 'IMMUTABLE: het testarchief kan niet gewijzigd worden' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_test_ride_archive ON public.chiron_test_ride_archive;
CREATE TRIGGER guard_test_ride_archive BEFORE UPDATE ON public.chiron_test_ride_archive
  FOR EACH ROW EXECUTE FUNCTION public.guard_test_ride_archive();

-- ===== A5: test rides & credentials server-side only =====
DROP POLICY IF EXISTS "Company managers can delete their test rides" ON public.chiron_test_rides;
DROP POLICY IF EXISTS "Company managers can insert test rides" ON public.chiron_test_rides;
DROP POLICY IF EXISTS "Company managers can update their test rides" ON public.chiron_test_rides;
DROP POLICY IF EXISTS "Platform admins full access test rides" ON public.chiron_test_rides;
CREATE POLICY "Platform admins view test rides" ON public.chiron_test_rides FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'));
REVOKE INSERT, UPDATE, DELETE ON public.chiron_test_rides FROM authenticated, anon;
GRANT ALL ON public.chiron_test_rides TO service_role;

DROP POLICY IF EXISTS "Company managers can delete their own API credentials" ON public.company_api_credentials;
DROP POLICY IF EXISTS "Company managers can insert their own API credentials" ON public.company_api_credentials;
DROP POLICY IF EXISTS "Company managers can update their own API credentials" ON public.company_api_credentials;
DROP POLICY IF EXISTS "Platform admins full access api credentials" ON public.company_api_credentials;
CREATE POLICY "Platform admins view api credentials" ON public.company_api_credentials FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'));
REVOKE INSERT, UPDATE, DELETE ON public.company_api_credentials FROM authenticated, anon;
GRANT ALL ON public.company_api_credentials TO service_role;

CREATE OR REPLACE FUNCTION public._can_manage_company(_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(auth.role(),'') = 'service_role'
      OR public.has_role(auth.uid(), 'platform_admin')
      OR (public.has_role(auth.uid(), 'company_manager') AND public.get_user_company_id(auth.uid()) = _company_id)
$$;

CREATE OR REPLACE FUNCTION public.complete_chiron_test_phase(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _existing timestamptz; _ok int;
BEGIN
  IF NOT public._can_manage_company(_company_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT min(test_phase_completed_at) INTO _existing FROM company_api_credentials
   WHERE company_id = _company_id AND provider = 'chiron' AND test_phase_completed_at IS NOT NULL;
  IF _existing IS NULL THEN
    SELECT count(*) INTO _ok FROM (
      SELECT ritnummer FROM chiron_test_rides
       WHERE company_id = _company_id AND request_payload IS NOT NULL
         AND NOT (coalesce(chiron_response,'{}'::jsonb) ? 'demo')
       GROUP BY ritnummer
      HAVING bool_and(success AND coalesce(cardinality(error_codes),0) = 0)
         AND bool_or(status = 'vertrek') AND bool_or(status = 'aankomst')
    ) t;
    IF _ok < 10 THEN
      RETURN jsonb_build_object('completed', false, 'successful_rides', _ok, 'required', 10);
    END IF;
    _existing := now();
  END IF;
  UPDATE company_api_credentials SET test_phase_completed_at = _existing
   WHERE company_id = _company_id AND provider = 'chiron' AND test_phase_completed_at IS NULL;
  RETURN jsonb_build_object('completed', true, 'completed_at', _existing);
END $$;

CREATE OR REPLACE FUNCTION public.reset_chiron_test_phase(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public._can_manage_company(_company_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  DELETE FROM chiron_test_rides WHERE company_id = _company_id;
  UPDATE company_api_credentials SET test_phase_completed_at = NULL, environment = 'test'
   WHERE company_id = _company_id AND provider = 'chiron';
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_credential_active(_id uuid, _active boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  UPDATE company_api_credentials SET is_active = _active, updated_at = now() WHERE id = _id;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.admin_delete_company_chiron_data(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  DELETE FROM chiron_test_rides WHERE company_id = _company_id;
  DELETE FROM company_api_credentials WHERE company_id = _company_id;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE EXECUTE ON FUNCTION public._can_manage_company(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public._can_manage_company(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.complete_chiron_test_phase(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.complete_chiron_test_phase(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.reset_chiron_test_phase(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.reset_chiron_test_phase(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.admin_set_credential_active(uuid, boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_set_credential_active(uuid, boolean) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_delete_company_chiron_data(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_delete_company_chiron_data(uuid) TO authenticated;