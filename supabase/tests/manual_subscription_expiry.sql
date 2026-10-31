-- Regression test: execute with a privileged database connection; always roll back.
BEGIN;
UPDATE public.companies SET subscription_source='manual', manual_status='active',
  manual_ends_at='2026-07-21T00:00:00Z', lifecycle_state='active_paid_subscription'
WHERE id='648a9667-c2c3-42c0-bb53-db28c377e624';
SELECT public.expire_manual_subscriptions();
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id='648a9667-c2c3-42c0-bb53-db28c377e624'
    AND manual_status='expired' AND subscription_source='none' AND lifecycle_state='cancelled') THEN
    RAISE EXCEPTION 'Expired July 21 manual subscription must lose paid lifecycle';
  END IF;
  IF has_function_privilege('anon','public.expire_manual_subscriptions()','EXECUTE')
    OR has_function_privilege('authenticated','public.expire_manual_subscriptions()','EXECUTE') THEN
    RAISE EXCEPTION 'Manual expiry must not be executable by app visitors';
  END IF;
END $$;
ROLLBACK;