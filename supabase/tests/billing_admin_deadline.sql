-- Isolated test only; mocked role helper and all rows roll back.
BEGIN;
CREATE OR REPLACE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
INSERT INTO public.companies(id,subscription_source,lifecycle_state,requires_payment_method)
VALUES ('00000000-0000-4000-8000-000000000001','manual','cancelled',false);
DO $$
DECLARE test_id uuid := '00000000-0000-4000-8000-000000000001'; gate jsonb;
BEGIN
  BEGIN
    PERFORM public.admin_set_billing_gate(test_id,false,now()+interval '30 days');
    RAISE EXCEPTION 'deadline without start was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'BILLING_GRACE_START_REQUIRED' THEN RAISE; END IF;
  END;
  PERFORM public.admin_set_billing_gate(test_id,true,NULL);
  IF NOT (SELECT billing_exempt FROM companies WHERE id=test_id) THEN RAISE EXCEPTION 'exemption must remain editable without start'; END IF;
  UPDATE companies SET billing_grace_started_at=now() WHERE id=test_id;
  BEGIN
    PERFORM public.admin_set_billing_gate(test_id,false,now()+interval '14 days'-interval '1 second');
    RAISE EXCEPTION 'deadline under fourteen days was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'BILLING_DEADLINE_TOO_EARLY' THEN RAISE; END IF;
  END;
  gate := public.admin_set_billing_gate(test_id,false,now()+interval '14 days'+interval '1 second');
  IF (gate->>'deadline')::timestamptz IS DISTINCT FROM now()+interval '14 days'+interval '1 second' THEN RAISE EXCEPTION 'extension after fourteen days must be accepted'; END IF;
  PERFORM public.admin_set_billing_gate(test_id,false,now()+interval '30 days');
  BEGIN
    PERFORM public.admin_set_billing_gate(test_id,false,now()+interval '20 days');
    RAISE EXCEPTION 'shortening existing extension was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'BILLING_DEADLINE_TOO_EARLY' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_set_billing_gate(test_id,false,NULL);
    RAISE EXCEPTION 'clearing extension was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'BILLING_DEADLINE_TOO_EARLY' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
