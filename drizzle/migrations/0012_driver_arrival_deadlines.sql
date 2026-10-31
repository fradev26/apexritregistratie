CREATE OR REPLACE FUNCTION public.get_my_pending_arrivals()
RETURNS TABLE(id uuid, start_time timestamptz, pickup_address text, price_eur numeric, deadline timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT r.id,r.start_time,r.pickup_address,r.price_eur,r.start_time + interval '5 days'
 FROM public.rides r JOIN public.drivers d ON d.id=r.driver_id AND d.company_id=r.company_id
 WHERE d.user_id=auth.uid() AND r.driver_input_requested_at IS NOT NULL AND r.driver_input_received_at IS NULL AND r.start_time > now() - interval '5 days'
 ORDER BY r.start_time ASC;
$$;
REVOKE ALL ON FUNCTION public.get_my_pending_arrivals() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_pending_arrivals() TO authenticated;
CREATE OR REPLACE FUNCTION public.driver_submit_arrival(_ride_id uuid, _ts timestamptz, _lat double precision, _lng double precision, _afstand_km numeric, _prijs_eur numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; o chiron_outbox; _demo boolean; _fields jsonb; _res jsonb; _price numeric;
BEGIN
 SELECT * INTO r FROM rides WHERE id=_ride_id FOR UPDATE;
 IF NOT FOUND OR auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM drivers d WHERE d.id=r.driver_id AND d.company_id=r.company_id AND d.user_id=auth.uid()) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF r.driver_input_requested_at IS NULL OR r.driver_input_received_at IS NOT NULL OR r.ride_status NOT IN ('started','arrived','completed') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
 IF r.start_time <= now() - interval '5 days' THEN RAISE EXCEPTION 'DEADLINE_PASSED'; END IF;
 IF _ts IS NULL OR NOT isfinite(_ts) OR r.start_time IS NULL OR _ts <= r.start_time OR _ts > now() THEN RAISE EXCEPTION 'INVALID_TIME'; END IF;
 IF _afstand_km IS NULL OR _afstand_km < 0 OR _afstand_km::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_DISTANCE'; END IF;
 IF _lat IS NULL OR _lng IS NULL OR _lat::text IN ('NaN','Infinity','-Infinity') OR _lng::text IN ('NaN','Infinity','-Infinity') OR abs(_lat)>90 OR abs(_lng)>180 OR (_lat=0 AND _lng=0) THEN RAISE EXCEPTION 'INVALID_LOCATION'; END IF;
 SELECT is_demo INTO _demo FROM companies WHERE id=r.company_id;
 _price := coalesce(r.price_eur,r.kostprijs_eur,_prijs_eur);
 IF r.ride_status IN ('started','arrived') AND _price IS NULL THEN RETURN jsonb_build_object('error','PRICE_MISSING'); END IF;
 IF _price IS NOT NULL AND (_price < 0 OR _price::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_PRICE'; END IF;
 PERFORM set_config('apex.ride_rpc','on',true);
 _fields := jsonb_build_object('tijdstip',_ts,'lat',_lat,'lng',_lng,'afstand_km',_afstand_km);
 IF coalesce(_demo,false) THEN
 UPDATE rides SET ride_status='completed',chiron_status='aankomst',end_time=_ts,completed_at=_ts,end_lat=_lat,end_lng=_lng,afstand_km=_afstand_km,price_eur=coalesce(price_eur,_price),kostprijs_eur=coalesce(kostprijs_eur,_price),is_error=false,chiron_open_issue=NULL,chiron_issue_deadline=NULL,chiron_issue_detail=NULL,manager_note=NULL,driver_late_completion=NULL,driver_input_received_at=now() WHERE id=r.id;
 RETURN jsonb_build_object('result',CASE WHEN r.ride_status='completed' THEN 'corrected' ELSE 'completed' END);
 END IF;
 IF r.ride_status IN ('started','arrived') THEN
 _res := public.complete_ride(r.id,_ts,_lat,_lng,_afstand_km,_price,r.payment_method::text,r.contractnummer,r.contractant);
 IF coalesce((_res->>'duplicate')::boolean,false) THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
 UPDATE rides SET driver_input_received_at=now() WHERE id=r.id;
 RETURN jsonb_build_object('result','completed');
 END IF;
 SELECT * INTO o FROM chiron_outbox WHERE company_id=r.company_id AND ritnummer=r.ritnummer AND message_type='aankomst' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ARRIVAL_MESSAGE_NOT_FOUND'; END IF;
 IF o.state='sending' THEN RAISE EXCEPTION 'MESSAGE_BUSY'; END IF;
 UPDATE chiron_outbox SET payload=payload || _fields,request_body=NULL,state='pending',attempts=0,next_attempt_at=now(),locked_at=NULL,escalated_at=NULL,correction_log=coalesce(correction_log,'[]'::jsonb) || jsonb_build_array(jsonb_build_object('at',now(),'by','driver','previous_state',o.state,'previous_codes',o.last_error_codes,'fields',_fields)) WHERE id=o.id;
 UPDATE rides SET end_time=_ts,completed_at=_ts,end_lat=_lat,end_lng=_lng,afstand_km=_afstand_km,driver_late_completion=NULL,is_error=false,chiron_open_issue=NULL,chiron_issue_deadline=NULL,chiron_issue_detail=NULL,manager_note=NULL,driver_input_received_at=now() WHERE id=r.id;
 RETURN jsonb_build_object('result','corrected');
END $$;
REVOKE ALL ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric,numeric) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.driver_submit_arrival(uuid,timestamptz,double precision,double precision,numeric,numeric) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_chiron_notification_candidates()
RETURNS TABLE(company_id uuid,company_name text,contact_email text,kind text,item_key text,ritnummer text,message_type text,error_codes text[],error_message text,deadline timestamptz,last_batch_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH items AS (
 SELECT o.company_id,CASE WHEN o.state='expired' THEN 'expired' WHEN o.escalated_at IS NOT NULL AND o.state IN ('pending','failed_config','needs_correction','rejected') THEN 'escalated' WHEN o.state='failed_config' THEN 'failed_config' WHEN o.state='needs_correction' THEN 'needs_correction' WHEN o.state='rejected' THEN 'rejected' WHEN o.state='pending' AND o.created_at < now()-interval '15 minutes' THEN 'pending_stale' END AS kind,
 o.id::text || ':' || COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(o.correction_log)='array' THEN o.correction_log END),0)::text AS item_key,o.ritnummer,o.message_type,o.last_error_codes,o.last_error_message,NULL::timestamptz AS deadline
 FROM chiron_outbox o WHERE o.state IN ('expired','failed_config','needs_correction','rejected','pending')
 UNION ALL SELECT r.company_id,'missing_arrival_open',r.id::text || ':' || r.auto_closed_at::text,r.ritnummer,'aankomst',NULL,r.chiron_issue_detail,r.start_time+interval '5 days' FROM rides r WHERE r.chiron_open_issue='missing_arrival' AND r.auto_closed_at IS NOT NULL AND r.ride_status IN ('started','arrived') AND r.start_time > now()-interval '5 days'
 UNION ALL SELECT r.company_id,'missing_arrival_due',r.id::text || ':' || r.chiron_issue_deadline::text,r.ritnummer,'aankomst',NULL,r.chiron_issue_detail,r.start_time+interval '5 days' FROM rides r WHERE r.chiron_open_issue='missing_arrival' AND r.start_time > now()-interval '5 days' AND r.start_time+interval '5 days' <= now()+interval '24 hours'
 UNION ALL SELECT r.company_id,'offline_action_rejected',r.id::text || ':' || r.chiron_issue_deadline::text,r.ritnummer,NULL,NULL,r.chiron_issue_detail,r.chiron_issue_deadline FROM rides r WHERE r.chiron_open_issue='offline_action_rejected'
 UNION ALL SELECT r.company_id,'driver_late_completion',r.id::text || ':' || (r.driver_late_completion->>'submitted_at'),r.ritnummer,'aankomst',NULL,'Chauffeur rondde de rit later af met andere gegevens',NULL FROM rides r WHERE r.driver_late_completion IS NOT NULL
 ) SELECT i.company_id,c.name,c.contact_email,i.kind,i.item_key,i.ritnummer,i.message_type,i.last_error_codes,i.last_error_message,i.deadline,(SELECT max(n.created_at) FROM chiron_notifications n WHERE n.company_id=i.company_id) FROM items i JOIN companies c ON c.id=i.company_id AND NOT c.is_demo WHERE i.kind IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chiron_notifications n WHERE n.kind=i.kind AND n.item_key=i.item_key);
$$;