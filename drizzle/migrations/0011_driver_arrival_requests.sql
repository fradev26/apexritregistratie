ALTER TABLE public.rides ADD COLUMN driver_input_requested_at timestamptz;
ALTER TABLE public.rides ADD COLUMN driver_input_received_at timestamptz;

CREATE OR REPLACE FUNCTION public.guard_driver_arrival_request()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.driver_input_requested_at IS NOT NULL OR NEW.driver_input_received_at IS NOT NULL THEN RAISE EXCEPTION 'PROTECTED_FIELD' USING ERRCODE='42501'; END IF;
    ELSIF ROW(NEW.driver_input_requested_at, NEW.driver_input_received_at) IS DISTINCT FROM ROW(OLD.driver_input_requested_at, OLD.driver_input_received_at) THEN
      RAISE EXCEPTION 'PROTECTED_FIELD' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_driver_arrival_request() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_driver_arrival_request BEFORE INSERT OR UPDATE ON public.rides FOR EACH ROW EXECUTE FUNCTION public.guard_driver_arrival_request();

CREATE OR REPLACE FUNCTION public.auto_complete_ride(_ride_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _deadline timestamptz; _job uuid;
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND OR r.ride_status NOT IN ('started','arrived') OR r.auto_close_reason IS NOT NULL THEN RETURN jsonb_build_object('result','skipped'); END IF;
  _deadline := coalesce(r.start_time, now()) + interval '5 days';
  UPDATE rides SET auto_close_reason = _reason, auto_closed_at = now(),
    driver_input_requested_at = now(), chiron_open_issue = 'missing_arrival',
    chiron_issue_deadline = _deadline, chiron_issue_detail = 'Automatisch gedetecteerd: rit zonder aankomst', is_error = true,
    manager_note = 'Rit zonder aankomst — vul prijs en eindpunt aan vóór ' || to_char(_deadline AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI') WHERE id = r.id;
  IF r.driver_id IS NOT NULL AND EXISTS (SELECT 1 FROM driver_push_tokens WHERE driver_id = r.driver_id) THEN
    INSERT INTO driver_push_queue(ride_id, driver_id, kind) VALUES (r.id, r.driver_id, 'ride_open') RETURNING id INTO _job;
  END IF;
  RETURN jsonb_build_object('result','task','push_job_id', _job);
END $$;

-- Six-argument overload permits supplying a missing price, never overwriting an existing one.
CREATE FUNCTION public.driver_submit_arrival(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; o chiron_outbox; _demo boolean; _fields jsonb; _res jsonb; _price numeric;
BEGIN
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND OR auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM drivers d WHERE d.id = r.driver_id AND d.company_id = r.company_id AND d.user_id = auth.uid()
  ) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF r.driver_input_requested_at IS NULL OR r.driver_input_received_at IS NOT NULL OR r.ride_status NOT IN ('started','arrived','completed') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
  IF _ts IS NULL OR NOT isfinite(_ts) OR r.start_time IS NULL OR _ts <= r.start_time OR _ts > now() THEN RAISE EXCEPTION 'INVALID_TIME'; END IF;
  IF _afstand_km IS NULL OR _afstand_km < 0 OR _afstand_km::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_DISTANCE'; END IF;
  IF _lat IS NULL OR _lng IS NULL OR _lat::text IN ('NaN','Infinity','-Infinity') OR _lng::text IN ('NaN','Infinity','-Infinity') OR abs(_lat)>90 OR abs(_lng)>180 OR (_lat=0 AND _lng=0) THEN RAISE EXCEPTION 'INVALID_LOCATION'; END IF;
  SELECT is_demo INTO _demo FROM companies WHERE id = r.company_id;
  _price := coalesce(r.price_eur, r.kostprijs_eur, _prijs_eur);
  IF r.ride_status IN ('started','arrived') AND _price IS NULL THEN RETURN jsonb_build_object('error','PRICE_MISSING'); END IF;
  IF _price IS NOT NULL AND (_price < 0 OR _price::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_PRICE'; END IF;
  PERFORM set_config('apex.ride_rpc','on',true);
  _fields := jsonb_build_object('tijdstip',_ts,'lat',_lat,'lng',_lng,'afstand_km',_afstand_km);
  -- Demo branch deliberately bypasses the outbox entirely.
  IF coalesce(_demo,false) THEN
    UPDATE rides SET ride_status='completed', chiron_status='aankomst', end_time=_ts, completed_at=_ts,
      end_lat=_lat, end_lng=_lng, afstand_km=_afstand_km, price_eur=coalesce(price_eur,_price), kostprijs_eur=coalesce(kostprijs_eur,_price),
      is_error=false, chiron_open_issue=NULL, chiron_issue_deadline=NULL, chiron_issue_detail=NULL, manager_note=NULL,
      driver_late_completion=NULL, driver_input_received_at=now() WHERE id=r.id;
    RETURN jsonb_build_object('result',CASE WHEN r.ride_status='completed' THEN 'corrected' ELSE 'completed' END);
  END IF;
  IF r.ride_status IN ('started','arrived') THEN
    _res := public.complete_ride(r.id,_ts,_lat,_lng,_afstand_km,_price,r.payment_method::text,r.contractnummer,r.contractant);
    IF coalesce((_res->>'duplicate')::boolean,false) THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
    UPDATE rides SET driver_input_received_at=now() WHERE id=r.id;
    RETURN jsonb_build_object('result','completed');
  END IF;
  IF _ts < now() - interval '5 days' THEN
    UPDATE rides SET driver_late_completion = _fields || jsonb_build_object('prijs_eur',r.price_eur,'betaalwijze',r.payment_method,'submitted_at',now(),'by','driver'),
      driver_input_received_at=now() WHERE id=r.id;
    -- Existing get_chiron_notification_candidates/chiron-notify delivers driver_late_completion to the manager.
    RETURN jsonb_build_object('result','stored_for_manager');
  END IF;
  SELECT * INTO o FROM chiron_outbox WHERE company_id=r.company_id AND ritnummer=r.ritnummer AND message_type='aankomst' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ARRIVAL_MESSAGE_NOT_FOUND'; END IF;
  IF o.state='sending' THEN RAISE EXCEPTION 'MESSAGE_BUSY'; END IF;
  UPDATE chiron_outbox SET payload=payload || _fields, request_body=NULL, state='pending', attempts=0,
    next_attempt_at=now(), locked_at=NULL, escalated_at=NULL,
    correction_log=coalesce(correction_log,'[]'::jsonb) || jsonb_build_array(jsonb_build_object('at',now(),'by','driver','previous_state',o.state,'previous_codes',o.last_error_codes,'fields',_fields)) WHERE id=o.id;
  UPDATE rides SET end_time=_ts, completed_at=_ts, end_lat=_lat, end_lng=_lng, afstand_km=_afstand_km,
    driver_late_completion=NULL, is_error=false, chiron_open_issue=NULL, chiron_issue_deadline=NULL, chiron_issue_detail=NULL,
    manager_note=NULL, driver_input_received_at=now() WHERE id=r.id;
  RETURN jsonb_build_object('result','corrected');
END $$;
REVOKE ALL ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric,numeric) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric,numeric) TO authenticated;
CREATE FUNCTION public.driver_submit_arrival(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision, _afstand_km numeric)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.driver_submit_arrival(_ride_id,_ts,_lat,_lng,_afstand_km,NULL::numeric);
$$;
REVOKE ALL ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric) TO authenticated;
