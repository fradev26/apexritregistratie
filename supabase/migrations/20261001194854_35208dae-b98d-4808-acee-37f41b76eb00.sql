REVOKE EXECUTE ON FUNCTION public.generate_invoice_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_invoice_number() TO service_role;
REVOKE EXECUTE ON FUNCTION public.generate_sepa_mandate_reference(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_sepa_mandate_reference(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public._company_read_allowed(p_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(auth.role(),'') IN ('service_role','')
      OR (auth.uid() IS NOT NULL AND (public._can_manage_company(p_company_id)
          OR public.has_role(auth.uid(),'platform_admin')))
$$;
REVOKE EXECUTE ON FUNCTION public._company_read_allowed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._company_read_allowed(uuid) TO authenticated, service_role;

ALTER FUNCTION public.get_effective_subscription(uuid) RENAME TO _get_effective_subscription_unchecked;
ALTER FUNCTION public.get_onboarding_status(uuid) RENAME TO _get_onboarding_status_unchecked;
ALTER FUNCTION public.get_lifecycle_state(uuid) RENAME TO _get_lifecycle_state_unchecked;
REVOKE EXECUTE ON FUNCTION public._get_effective_subscription_unchecked(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._get_onboarding_status_unchecked(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._get_lifecycle_state_unchecked(uuid) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE r record; rt text;
BEGIN
  FOR r IN SELECT unnest(ARRAY['get_effective_subscription','get_onboarding_status','get_lifecycle_state']) AS n LOOP
    SELECT pg_get_function_result(('public._'||r.n||'_unchecked(uuid)')::regprocedure) INTO rt;
    EXECUTE format($f$
      CREATE FUNCTION public.%1$I(p_company_id uuid) RETURNS %2$s
      LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $b$
      BEGIN
        IF NOT public._company_read_allowed(p_company_id) THEN
          RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
        END IF;
        RETURN public.%3$I(p_company_id);
      END $b$;
      REVOKE EXECUTE ON FUNCTION public.%1$I(uuid) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.%1$I(uuid) TO authenticated, service_role;
    $f$, r.n, rt, '_'||r.n||'_unchecked');
  END LOOP;
END $$;

-- L3: client error logs via RPC
DROP POLICY IF EXISTS "Anyone can insert error logs" ON public.client_error_logs;
DROP POLICY IF EXISTS "Anyone can insert chat_leads" ON public.chat_leads;
REVOKE INSERT ON public.client_error_logs FROM anon, authenticated;
REVOKE INSERT ON public.chat_leads FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.log_client_error(
  _error_message text, _error_stack text, _component_stack text, _page_url text,
  _user_agent text, _severity text, _company_id uuid, _user_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_ua text := left(coalesce(_user_agent,''),500); v_cnt int;
BEGIN
  IF _error_message IS NULL OR length(trim(_error_message)) = 0 THEN RETURN; END IF;
  IF coalesce(_severity,'error') NOT IN ('error','warning','critical') THEN _severity := 'error'; END IF;
  SELECT count(*) INTO v_cnt FROM client_error_logs WHERE created_at > now() - interval '1 minute';
  IF v_cnt >= 300 THEN RETURN; END IF;
  SELECT count(*) INTO v_cnt FROM client_error_logs
   WHERE created_at > now() - interval '1 minute'
     AND (CASE WHEN v_uid IS NOT NULL THEN user_id = v_uid ELSE user_id IS NULL AND user_agent = v_ua END);
  IF v_cnt >= 30 THEN RETURN; END IF;
  INSERT INTO client_error_logs(error_message, error_stack, component_stack, page_url, user_agent,
    severity, user_id, company_id, user_role)
  VALUES (left(_error_message,2000), left(_error_stack,5000), left(_component_stack,3000),
    left(_page_url,1000), v_ua, coalesce(_severity,'error'), v_uid,
    CASE WHEN v_uid IS NOT NULL AND _company_id IS NOT NULL AND public._can_manage_company(_company_id) THEN _company_id END,
    CASE WHEN v_uid IS NOT NULL THEN left(_user_role,40) END);
END $$;
REVOKE EXECUTE ON FUNCTION public.log_client_error(text,text,text,text,text,text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_client_error(text,text,text,text,text,text,uuid,text) TO anon, authenticated, service_role;

-- M7 / M9: cron jobs
SELECT cron.unschedule('simulate-demo-rides-hourly');
SELECT cron.schedule('send-onboarding-reminders-daily', '0 9 * * *', $c$
  SELECT net.http_post(
    url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/send-onboarding-reminders',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='cron_secret')),
    body := '{"time":"scheduled"}'::jsonb);
$c$);
SELECT cron.schedule('billing-notifications-daily', '0 7 * * *', $c$
  SELECT net.http_post(
    url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/billing-notifications-cron',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='cron_secret')),
    body := jsonb_build_object('scheduled_at', now()));
$c$);