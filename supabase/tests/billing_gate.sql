-- Run against an isolated PostgreSQL test database with the live billing_gate_status definition.
-- Everything is rolled back; no Stripe, email, Chiron or production data is touched.
BEGIN;
INSERT INTO public.companies(id,subscription_source,lifecycle_state,requires_payment_method,stripe_subscription_id,subscription_status)
VALUES ('00000000-0000-4000-8000-000000000001','manual','cancelled',false,'sub_test_daybreak','active');
DO $$
DECLARE test_id uuid := '00000000-0000-4000-8000-000000000001'; gate jsonb;
BEGIN
  gate := public.billing_gate_status(test_id);
  IF gate->>'state'<>'grace' OR gate->>'deadline' IS NOT NULL THEN RAISE EXCEPTION 'test IDs require grace without deadline before notice'; END IF;
  UPDATE companies SET billing_block_after=now()-interval '1 day' WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF gate->>'state' IS DISTINCT FROM 'grace' OR gate->>'deadline' IS NOT NULL THEN RAISE EXCEPTION 'past override without notice must never block or set deadline'; END IF;
  UPDATE companies SET billing_block_after=now()+interval '30 days' WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF gate->>'state' IS DISTINCT FROM 'grace' OR gate->>'deadline' IS NOT NULL THEN RAISE EXCEPTION 'future override without notice must not set deadline'; END IF;
  UPDATE companies SET billing_block_after=NULL WHERE companies.id=test_id;
  UPDATE companies SET billing_notice_sent_at=now() WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF gate->>'state'<>'grace' OR (gate->>'deadline')::timestamptz <> now()+interval '14 days' THEN RAISE EXCEPTION 'notice grants exactly fourteen days'; END IF;
  UPDATE companies SET billing_block_after=now()-interval '1 day' WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF gate->>'state' IS DISTINCT FROM 'grace' OR (gate->>'deadline')::timestamptz IS DISTINCT FROM now()+interval '14 days' THEN RAISE EXCEPTION 'early override must clamp to fourteen days after notice'; END IF;
  UPDATE companies SET billing_block_after=now()+interval '30 days' WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF (gate->>'deadline')::timestamptz IS DISTINCT FROM now()+interval '30 days' THEN RAISE EXCEPTION 'later override must extend deadline'; END IF;
  UPDATE companies SET billing_block_after=now()+interval '20 days' WHERE companies.id=test_id;
  gate := public.billing_gate_status(test_id);
  IF (gate->>'deadline')::timestamptz IS DISTINCT FROM now()+interval '20 days' THEN RAISE EXCEPTION 'override can move earlier while above fourteen day minimum'; END IF;
  UPDATE companies SET billing_block_after=NULL WHERE companies.id=test_id;
  UPDATE companies SET billing_notice_sent_at=now()-interval '14 days' WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'blocked' THEN RAISE EXCEPTION 'blocked at fourteen day boundary'; END IF;
  UPDATE companies SET billing_block_after=now()+interval '1 day' WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'grace' THEN RAISE EXCEPTION 'admin deadline takes precedence'; END IF;
  UPDATE companies SET billing_exempt=true WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'exempt must bypass billing'; END IF;
  UPDATE companies SET billing_exempt=false,is_demo=true WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'demo must bypass billing'; END IF;
  UPDATE companies SET is_demo=false,is_internal=true WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'internal must bypass billing'; END IF;
  UPDATE companies SET is_internal=false,subscription_source='none',lifecycle_state='onboarding_free',requires_payment_method=true WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'standard signup remains in existing checkout'; END IF;
  UPDATE companies SET subscription_source='manual',lifecycle_state='active_paid_subscription',requires_payment_method=false,stripe_subscription_id='sub_live' WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'live active subscription must bypass'; END IF;
  UPDATE companies SET subscription_status='trialing' WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'live trialing subscription must bypass'; END IF;
  UPDATE companies SET subscription_status='past_due' WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'ok' THEN RAISE EXCEPTION 'live past_due subscription must bypass'; END IF;
  UPDATE companies SET subscription_status='canceled',billing_block_after=now() WHERE companies.id=test_id;
  IF public.billing_gate_status(test_id)->>'state'<>'blocked' THEN RAISE EXCEPTION 'cancelled subscription blocked only at deadline'; END IF;
END $$;
ROLLBACK;