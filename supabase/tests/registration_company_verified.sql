-- Regression test: execute with a privileged database connection; always roll back.
BEGIN;
DO $$
DECLARE v_id uuid;
BEGIN
  v_id := public.create_registration_company('Test Reg BV','0999.888.777','','reg-test@example.invalid','');
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id=v_id AND admin_verification_status='verified') THEN
    RAISE EXCEPTION 'New self-registrations must start verified';
  END IF;
  BEGIN
    PERFORM public.create_registration_company('Dup BV','0999888777','','dup@example.invalid','');
    RAISE EXCEPTION 'Duplicate KBO must be refused';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $$;
ROLLBACK;
