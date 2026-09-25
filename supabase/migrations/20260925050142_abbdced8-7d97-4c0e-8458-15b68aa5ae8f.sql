CREATE TABLE public.chiron_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ride_id uuid REFERENCES public.rides(id) ON DELETE SET NULL,
  ritnummer text NOT NULL,
  message_type text NOT NULL CHECK (message_type IN ('reservatie','vertrek','aankomst')),
  environment text NOT NULL DEFAULT 'production' CHECK (environment IN ('test','production')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_body text,
  broncreatiedatum timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sending','sent','sent_with_warnings','needs_correction','rejected','failed_config','expired')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_http_status integer,
  last_error_codes text[],
  last_error_message text,
  last_response jsonb,
  escalated_at timestamptz,
  correction_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, ritnummer, message_type)
);

GRANT SELECT ON public.chiron_outbox TO authenticated;
GRANT ALL ON public.chiron_outbox TO service_role;
ALTER TABLE public.chiron_outbox ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers read own company outbox" ON public.chiron_outbox
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin')
     OR (public.has_role(auth.uid(), 'company_manager') AND company_id = public.get_user_company_id(auth.uid())));

CREATE INDEX chiron_outbox_due_idx ON public.chiron_outbox (next_attempt_at) WHERE state IN ('pending','sending');
CREATE INDEX chiron_outbox_ride_idx ON public.chiron_outbox (ride_id);

CREATE TRIGGER update_chiron_outbox_updated_at BEFORE UPDATE ON public.chiron_outbox
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ Gedeelde gate-controle ============
CREATE OR REPLACE FUNCTION public._chiron_ride_gate(_ride public.rides, _is_start boolean)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; _uid uuid := auth.uid(); _ok boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED: niet ingelogd'; END IF;
  _ok := public.has_role(_uid, 'platform_admin')
      OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = _ride.company_id)
      OR EXISTS (SELECT 1 FROM drivers d WHERE d.user_id = _uid AND d.company_id = _ride.company_id
                 AND (_ride.driver_id IS NULL OR d.id = _ride.driver_id));
  IF NOT _ok THEN RAISE EXCEPTION 'FORBIDDEN: geen toegang tot deze rit'; END IF;

  SELECT payment_status, requires_payment_method, exploitatievergunning_nummer INTO c
    FROM companies WHERE id = _ride.company_id;
  IF _is_start THEN
    IF c.requires_payment_method IS DISTINCT FROM false AND c.payment_status IN ('past_due','failed') THEN
      RAISE EXCEPTION 'PAYMENT_OVERDUE: Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.';
    END IF;
    IF c.exploitatievergunning_nummer IS NULL OR btrim(c.exploitatievergunning_nummer) = '' THEN
      RAISE EXCEPTION 'MISSING_EXPLOITATIE: Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen.';
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM company_api_credentials WHERE company_id = _ride.company_id
                 AND provider = 'chiron' AND is_active AND environment = 'production') THEN
    RAISE EXCEPTION 'NO_PRODUCTION_CONNECTION: Uw bedrijf heeft geen actieve Chiron-productiekoppeling.';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public._chiron_ride_gate(public.rides, boolean) FROM PUBLIC, anon, authenticated;

-- ============ start_ride ============
CREATE OR REPLACE FUNCTION public.start_ride(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _oid uuid; _vehicle uuid;
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  PERFORM public._chiron_ride_gate(r, true);

  SELECT id INTO _oid FROM chiron_outbox WHERE company_id = r.company_id AND ritnummer = r.ritnummer AND message_type = 'vertrek';
  IF _oid IS NOT NULL THEN
    RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', true);
  END IF;
  IF r.ride_status NOT IN ('assigned','draft') THEN
    RAISE EXCEPTION 'INVALID_STATE: rit kan niet gestart worden vanuit %', r.ride_status;
  END IF;

  _vehicle := r.vehicle_id;
  IF _vehicle IS NULL AND r.driver_id IS NOT NULL THEN
    SELECT vehicle_id INTO _vehicle FROM assignments WHERE driver_id = r.driver_id AND is_active LIMIT 1;
  END IF;

  IF r.ride_status = 'draft' THEN
    UPDATE rides SET ride_status = 'assigned' WHERE id = r.id;
  END IF;
  UPDATE rides SET ride_status = 'started', start_time = _ts, start_lat = _lat, start_lng = _lng,
    vehicle_id = _vehicle, chiron_status = 'vertrek'
  WHERE id = r.id;

  INSERT INTO chiron_outbox (company_id, ride_id, ritnummer, message_type, payload, broncreatiedatum)
  VALUES (r.company_id, r.id, r.ritnummer, 'vertrek',
          jsonb_build_object('tijdstip', _ts, 'lat', _lat, 'lng', _lng), _ts)
  RETURNING id INTO _oid;
  RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', false);
END $$;

-- ============ complete_ride ============
CREATE OR REPLACE FUNCTION public.complete_ride(
  _ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision,
  _afstand_km numeric, _prijs_eur numeric, _betaalwijze text,
  _contractnummer text DEFAULT NULL, _contractant text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _oid uuid;
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND: rit bestaat niet'; END IF;
  PERFORM public._chiron_ride_gate(r, false);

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
  IF _prijs_eur = 0 AND (coalesce(btrim(_contractnummer),'') = '' OR coalesce(btrim(_contractant),'') = '') THEN
    RAISE EXCEPTION 'CONTRACT_REQUIRED: prijs 0 kan enkel met contractnummer en contractant';
  END IF;

  UPDATE rides SET ride_status = 'completed', end_time = _ts, completed_at = _ts,
    end_lat = _lat, end_lng = _lng, afstand_km = _afstand_km, kostprijs_eur = _prijs_eur,
    price_eur = _prijs_eur, payment_method = nullif(_betaalwijze,'')::payment_method,
    contractnummer = nullif(btrim(coalesce(_contractnummer,'')),''),
    contractant = nullif(btrim(coalesce(_contractant,'')),''),
    chiron_status = 'aankomst'
  WHERE id = r.id;

  INSERT INTO chiron_outbox (company_id, ride_id, ritnummer, message_type, payload, broncreatiedatum)
  VALUES (r.company_id, r.id, r.ritnummer, 'aankomst',
    jsonb_build_object('tijdstip', _ts, 'lat', _lat, 'lng', _lng, 'afstand_km', _afstand_km,
      'prijs_eur', _prijs_eur, 'betaalwijze', _betaalwijze,
      'contractnummer', nullif(btrim(coalesce(_contractnummer,'')),''),
      'contractant', nullif(btrim(coalesce(_contractant,'')),'')), _ts)
  RETURNING id INTO _oid;
  RETURN jsonb_build_object('outbox_id', _oid, 'ride_id', r.id, 'duplicate', false);
END $$;

REVOKE ALL ON FUNCTION public.start_ride(uuid, timestamptz, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_ride(uuid, timestamptz, double precision, double precision) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text) TO authenticated;

-- ============ claim (service_role only) ============
CREATE OR REPLACE FUNCTION public.claim_chiron_outbox(_limit integer DEFAULT 20, _id uuid DEFAULT NULL)
RETURNS SETOF public.chiron_outbox LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT o.id FROM chiron_outbox o
    WHERE (_id IS NULL OR o.id = _id)
      AND ((o.state = 'pending' AND o.next_attempt_at <= now())
        OR (o.state = 'sending' AND o.locked_at < now() - interval '5 minutes'))
      AND (o.message_type <> 'aankomst' OR EXISTS (
            SELECT 1 FROM chiron_outbox v WHERE v.company_id = o.company_id AND v.ritnummer = o.ritnummer
              AND v.message_type = 'vertrek' AND v.state IN ('sent','sent_with_warnings')))
    ORDER BY o.broncreatiedatum, o.message_type DESC
    LIMIT greatest(1, least(_limit, 100))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE chiron_outbox o SET state = 'sending', locked_at = now(), attempts = o.attempts + 1
  FROM due WHERE o.id = due.id
  RETURNING o.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_chiron_outbox(integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_chiron_outbox(integer, uuid) TO service_role;

-- ============ correctie door manager ============
CREATE OR REPLACE FUNCTION public.correct_and_resend_outbox(_id uuid, _fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o chiron_outbox; _uid uuid := auth.uid(); _clean jsonb;
BEGIN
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
REVOKE ALL ON FUNCTION public.correct_and_resend_outbox(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.correct_and_resend_outbox(uuid, jsonb) TO authenticated;

-- ============ afgeleide status per rit ============
CREATE OR REPLACE VIEW public.ride_chiron_status WITH (security_invoker = true) AS
SELECT r.id AS ride_id, r.company_id, r.ritnummer,
  v.id AS vertrek_outbox_id, v.state AS vertrek_state, v.last_error_codes AS vertrek_error_codes, v.last_error_message AS vertrek_error, v.attempts AS vertrek_attempts,
  a.id AS aankomst_outbox_id, a.state AS aankomst_state, a.last_error_codes AS aankomst_error_codes, a.last_error_message AS aankomst_error, a.attempts AS aankomst_attempts
FROM rides r
LEFT JOIN chiron_outbox v ON v.company_id = r.company_id AND v.ritnummer = r.ritnummer AND v.message_type = 'vertrek'
LEFT JOIN chiron_outbox a ON a.company_id = r.company_id AND a.ritnummer = r.ritnummer AND a.message_type = 'aankomst'
WHERE v.id IS NOT NULL OR a.id IS NOT NULL;
GRANT SELECT ON public.ride_chiron_status TO authenticated;