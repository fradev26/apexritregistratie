-- lovable-cron-fallback-reviewed: existing 15-min jobs are only re-registered with a secret header; cadence unchanged
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'cron_secret') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Shared secret for pg_cron -> edge functions (x-cron-secret)');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.verify_cron_secret(_secret text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT _secret IS NOT NULL AND length(_secret) > 0 AND EXISTS (
    SELECT 1 FROM vault.decrypted_secrets WHERE name = 'cron_secret' AND decrypted_secret = _secret
  )
$$;
REVOKE ALL ON FUNCTION public.verify_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_cron_secret(text) TO service_role;

SELECT cron.unschedule('auto-close-stale-rides') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='auto-close-stale-rides');
SELECT cron.unschedule('monitor-api-health-every-15-min') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='monitor-api-health-every-15-min');

SELECT cron.schedule('auto-close-stale-rides', '*/15 * * * *', $cron$
  SELECT net.http_post(
    url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/auto-close-stale-rides',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='cron_secret')),
    body := jsonb_build_object('trigger','cron','ts',now())
  );
$cron$);

SELECT cron.schedule('monitor-api-health-every-15-min', '*/15 * * * *', $cron$
  SELECT net.http_post(
    url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/monitor-api-health',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='cron_secret')),
    body := jsonb_build_object('triggered_at',now())
  );
$cron$);