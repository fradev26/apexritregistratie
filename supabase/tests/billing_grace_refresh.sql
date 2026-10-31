BEGIN;
INSERT INTO companies(id,subscription_source,lifecycle_state,requires_payment_method,stripe_subscription_id,subscription_status)
VALUES ('00000000-0000-4000-8000-000000000001','manual','cancelled',false,'sub_live','canceled');
DO $$
DECLARE test_id uuid := '00000000-0000-4000-8000-000000000001'; started timestamptz;
BEGIN
  PERFORM refresh_billing_grace(test_id);
  SELECT billing_grace_started_at INTO started FROM companies WHERE id=test_id;
  IF started IS DISTINCT FROM now() THEN RAISE EXCEPTION 'cancellation must start grace automatically'; END IF;
  UPDATE companies SET billing_grace_started_at=now()-interval '2 days' WHERE id=test_id;
  PERFORM refresh_billing_grace();
  IF (SELECT billing_grace_started_at FROM companies WHERE id=test_id) IS DISTINCT FROM now()-interval '2 days' THEN RAISE EXCEPTION 'daily run must not restart existing grace'; END IF;
  UPDATE companies SET subscription_status='active' WHERE id=test_id;
  PERFORM refresh_billing_grace(test_id);
  IF (SELECT billing_grace_started_at FROM companies WHERE id=test_id) IS NOT NULL THEN RAISE EXCEPTION 'valid Stripe must reset grace'; END IF;
  UPDATE companies SET subscription_status='unpaid' WHERE id=test_id;
  PERFORM refresh_billing_grace();
  IF (SELECT billing_grace_started_at FROM companies WHERE id=test_id) IS DISTINCT FROM now() THEN RAISE EXCEPTION 'daily run must start grace for unpaid'; END IF;
  UPDATE companies SET billing_exempt=true WHERE id=test_id;
  PERFORM refresh_billing_grace();
  IF (SELECT billing_grace_started_at FROM companies WHERE id=test_id) IS NOT NULL THEN RAISE EXCEPTION 'exemption must reset grace'; END IF;
END $$;
ROLLBACK;