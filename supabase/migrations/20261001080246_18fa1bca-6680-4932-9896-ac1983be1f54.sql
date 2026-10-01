-- A3: productiecheck enkel bij start
CREATE OR REPLACE FUNCTION public._chiron_ride_gate(_ride rides, _is_start boolean)
 RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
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
  SELECT payment_status, requires_payment_method, exploitatievergunning_nummer INTO c
    FROM companies WHERE id = _ride.company_id;
  IF c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN ('past_due','failed') THEN
    RAISE EXCEPTION 'PAYMENT_OVERDUE: Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.';
  END IF;
  IF c.exploitatievergunning_nummer IS NULL OR btrim(c.exploitatievergunning_nummer) = '' THEN
    RAISE EXCEPTION 'MISSING_EXPLOITATIE: Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM company_api_credentials WHERE company_id = _ride.company_id
                 AND provider = 'chiron' AND is_active AND environment = 'production') THEN
    RAISE EXCEPTION 'NO_PRODUCTION_CONNECTION: Uw bedrijf heeft geen actieve Chiron-productiekoppeling.';
  END IF;
END $function$;

-- 4.3 contracten
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS chiron_contract_registered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contract_valid_from date,
  ADD COLUMN IF NOT EXISTS contract_valid_until date;

CREATE OR REPLACE FUNCTION public.validate_customer_contract()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.chiron_contract_registered THEN
    IF coalesce(btrim(NEW.contract_number),'') = '' OR coalesce(btrim(NEW.contract_party),'') = '' THEN
      RAISE EXCEPTION 'CONTRACT_INCOMPLETE: contractnummer en contractant zijn verplicht';
    END IF;
    IF NEW.contract_valid_from IS NULL OR NEW.contract_valid_until IS NULL THEN
      RAISE EXCEPTION 'CONTRACT_DATES_REQUIRED: start- en einddatum zijn verplicht';
    END IF;
    IF NEW.contract_valid_until < NEW.contract_valid_from THEN
      RAISE EXCEPTION 'CONTRACT_DATES_INVALID: einddatum ligt vóór startdatum';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS validate_customer_contract ON public.customers;
CREATE TRIGGER validate_customer_contract BEFORE INSERT OR UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.validate_customer_contract();

-- Chiron-taken op ritten
ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS chiron_open_issue text CHECK (chiron_open_issue IN ('missing_arrival','open_departure_cancelled')),
  ADD COLUMN IF NOT EXISTS chiron_issue_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS chiron_issue_detail text;
CREATE INDEX IF NOT EXISTS rides_chiron_open_issue_idx ON public.rides (company_id) WHERE chiron_open_issue IS NOT NULL;

ALTER TABLE public.chiron_outbox DROP CONSTRAINT IF EXISTS chiron_outbox_state_check;
ALTER TABLE public.chiron_outbox ADD CONSTRAINT chiron_outbox_state_check
  CHECK (state IN ('pending','sending','sent','sent_with_warnings','needs_correction','rejected','failed_config','expired','cancelled'));

-- Contractcontrole voor prijs 0. Geeft (contractnummer, contractant) terug.
CREATE OR REPLACE FUNCTION public._chiron_check_zero_price_contract(_ride rides, _nr text, _party text)
 RETURNS TABLE(nr text, party text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE cu customers; _dep date;
BEGIN
  IF _ride.customer_id IS NULL THEN
    RAISE EXCEPTION 'CONTRACT_NOT_CONFIRMED: prijs 0 kan enkel met een klant met bevestigd Chiron-contract';
  END IF;
  SELECT * INTO cu FROM customers WHERE id = _ride.customer_id AND company_id = _ride.company_id;
  IF NOT FOUND OR NOT cu.chiron_contract_registered THEN
    RAISE EXCEPTION 'CONTRACT_NOT_CONFIRMED: het contract van deze klant is niet bevestigd als geregistreerd in het Chiron-portaal';
  END IF;
  _dep := (coalesce(_ride.start_time, now()) AT TIME ZONE 'Europe/Brussels')::date;
  IF _dep < cu.contract_valid_from OR _dep > cu.contract_valid_until THEN
    RAISE EXCEPTION 'CONTRACT_NOT_VALID: het contract is niet geldig op het vertrektijdstip (% – %)', cu.contract_valid_from, cu.contract_valid_until;
  END IF;
  IF coalesce(btrim(_nr),'') <> '' AND btrim(_nr) <> btrim(cu.contract_number) THEN
    RAISE EXCEPTION 'CONTRACT_MISMATCH: contractnummer komt niet overeen met het contract van de klant';
  END IF;
  nr := btrim(cu.contract_number); party := btrim(cu.contract_party);
  RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public._chiron_check_zero_price_contract(rides, text, text) FROM PUBLIC, anon, authenticated;

-- Gemeenschappelijke afronding (zonder authenticatie — enkel intern aanroepen)
CREATE OR REPLACE FUNCTION public._complete_ride_core(r rides, _ts timestamptz, _lat double precision, _lng double precision,
  _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text, _contractant text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _oid uuid; _nr text := nullif(btrim(coalesce(_contractnummer,'')),''); _party text := nullif(btrim(coalesce(_contractant,'')),'');
BEGIN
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
REVOKE ALL ON FUNCTION public._complete_ride_core(rides, timestamptz, double precision, double precision, numeric, numeric, text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision,
  _afstand_km numeric, _prijs_eur numeric, _betaalwijze text, _contractnummer text DEFAULT NULL, _contractant text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE r rides;
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  PERFORM public._chiron_ride_gate(r, false);
  RETURN public._complete_ride_core(r, _ts, _lat, _lng, _afstand_km, _prijs_eur, _betaalwijze, _contractnummer, _contractant);
END $$;

-- 4.1 auto-close (service role): afsluiten via outbox, of taak voor manager
CREATE OR REPLACE FUNCTION public.auto_complete_ride(_ride_id uuid, _reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE r rides; _price numeric; _km numeric; _lat double precision; _lng double precision; _ts timestamptz; _missing text[] := '{}'; _res jsonb;
BEGIN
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
REVOKE ALL ON FUNCTION public.auto_complete_ride(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_complete_ride(uuid, text) TO service_role;

-- Manager vult rit zonder aankomst aan
CREATE OR REPLACE FUNCTION public.manager_complete_open_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision,
  _afstand_km numeric, _prijs_eur numeric, _contractnummer text DEFAULT NULL, _contractant text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  RETURN public._complete_ride_core(r, _ts, _lat, _lng, _afstand_km, _prijs_eur, NULL, _contractnummer, _contractant);
END $$;
REVOKE ALL ON FUNCTION public.manager_complete_open_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manager_complete_open_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resolve_open_departure(_ride_id uuid, _note text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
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
REVOKE ALL ON FUNCTION public.resolve_open_departure(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_open_departure(uuid, text) TO authenticated;

-- 4.2 annulatie na vertrek: niets naar Chiron
CREATE OR REPLACE FUNCTION public.handle_ride_cancel_after_departure()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _policy text; _cancelled int;
BEGIN
  IF NEW.ride_status = 'cancelled' AND OLD.ride_status IN ('started','arrived') THEN
    SELECT coalesce(value #>> '{}', 'mark_open_departure') INTO _policy FROM site_settings WHERE key = 'chiron_cancel_policy';
    _policy := coalesce(_policy, 'mark_open_departure');
    -- Nog niet verzonden berichten worden nooit meer verstuurd.
    UPDATE chiron_outbox SET state = 'cancelled', locked_at = NULL,
      last_error_message = 'Rit geannuleerd — niet verzonden.'
    WHERE ride_id = NEW.id AND state IN ('pending','needs_correction','rejected','failed_config');
    IF _policy = 'mark_open_departure' AND EXISTS (
      SELECT 1 FROM chiron_outbox WHERE ride_id = NEW.id AND message_type = 'vertrek' AND state IN ('sent','sent_with_warnings','sending')) THEN
      NEW.chiron_open_issue := 'open_departure_cancelled';
      NEW.chiron_issue_detail := 'Geannuleerd na vertrek — vertrek staat open bij Chiron.';
      NEW.chiron_issue_deadline := NULL;
    ELSE
      NEW.chiron_open_issue := NULL; NEW.chiron_issue_deadline := NULL; NEW.chiron_issue_detail := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS handle_ride_cancel_after_departure ON public.rides;
CREATE TRIGGER handle_ride_cancel_after_departure BEFORE UPDATE OF ride_status ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.handle_ride_cancel_after_departure();