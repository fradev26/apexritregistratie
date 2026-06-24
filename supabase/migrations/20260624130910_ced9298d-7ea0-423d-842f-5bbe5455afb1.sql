-- 1) admin_activity_log: explicit RESTRICTIVE deny on UPDATE/DELETE
CREATE POLICY "Block updates to audit log"
  ON public.admin_activity_log AS RESTRICTIVE
  FOR UPDATE TO public
  USING (false) WITH CHECK (false);

CREATE POLICY "Block deletes from audit log"
  ON public.admin_activity_log AS RESTRICTIVE
  FOR DELETE TO public
  USING (false);

-- 2) Move pg_trgm out of public (pg_net does not support SET SCHEMA)
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;
ALTER EXTENSION pg_trgm SET SCHEMA extensions;

-- 3) Fix get_user_company_id — restrict to company_manager role + deterministic
CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT company_id
  FROM public.user_roles
  WHERE user_id = _user_id
    AND role = 'company_manager'::app_role
    AND company_id IS NOT NULL
  ORDER BY company_id
  LIMIT 1
$$;

-- 4) Add search_path to pgmq wrapper functions
CREATE OR REPLACE FUNCTION public.enqueue_email(queue_name text, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN pgmq.send(queue_name, payload);
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN pgmq.send(queue_name, payload);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_email(queue_name text, message_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN pgmq.delete(queue_name, message_id);
EXCEPTION WHEN undefined_table THEN
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.read_email_batch(queue_name text, batch_size integer, vt integer)
RETURNS TABLE(msg_id bigint, read_ct integer, message jsonb)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY SELECT r.msg_id, r.read_ct, r.message FROM pgmq.read(queue_name, vt, batch_size) r;
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN;
END;
$$;

CREATE OR REPLACE FUNCTION public.move_to_dlq(source_queue text, dlq_name text, message_id bigint, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE new_id BIGINT;
BEGIN
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  PERFORM pgmq.delete(source_queue, message_id);
  RETURN new_id;
EXCEPTION WHEN undefined_table THEN
  BEGIN PERFORM pgmq.create(dlq_name); EXCEPTION WHEN OTHERS THEN NULL; END;
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  BEGIN PERFORM pgmq.delete(source_queue, message_id); EXCEPTION WHEN undefined_table THEN NULL; END;
  RETURN new_id;
END;
$$;

-- 5) Revoke EXECUTE on SECURITY DEFINER functions.
-- Admin / internal — revoke from public, anon, authenticated
DO $$
DECLARE
  fn text;
  admin_fns text[] := ARRAY[
    'public.admin_cancel_manual_subscription(uuid, text)',
    'public.admin_cancel_subscription(uuid, text)',
    'public.admin_grant_manual_subscription(uuid, uuid, uuid, integer, timestamptz, timestamptz, text, boolean)',
    'public.admin_grant_manual_subscription(uuid, uuid, uuid, integer, timestamptz, timestamptz, text, boolean, uuid)',
    'public.admin_pause_subscription(uuid, text)',
    'public.admin_resume_subscription(uuid)',
    'public.admin_search_managers(text)',
    'public.admin_update_invoice_status(uuid, invoice_status, text)',
    'public.apply_retention_offer(uuid, text, jsonb)',
    'public.apply_stripe_subscription(uuid, jsonb)',
    'public.auto_resume_expired_pauses()',
    'public.check_registration_rate_limit()',
    'public.cleanup_old_ride_data()',
    'public.create_registration_company(text, text, text, text, text)',
    'public.detect_broken_api_companies()',
    'public.detect_stuck_users()',
    'public.expire_manual_subscriptions()',
    'public.get_stripe_drift()',
    'public.get_voice_of_customer_stats()',
    'public.mark_api_alert_sent(uuid, smallint)',
    'public.activate_paid_subscription(uuid, text, uuid)',
    'public.delete_email(text, bigint)',
    'public.enqueue_email(text, jsonb)',
    'public.move_to_dlq(text, text, bigint, jsonb)',
    'public.read_email_batch(text, integer, integer)'
  ];
BEGIN
  FOREACH fn IN ARRAY admin_fns LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXCEPTION WHEN undefined_function THEN
      RAISE NOTICE 'Skipping unknown function: %', fn;
    END;
  END LOOP;
END $$;

-- User-self callable — keep authenticated only, revoke anon
DO $$
DECLARE
  fn text;
  user_fns text[] := ARRAY[
    'public.activate_manual_subscription(uuid, uuid, integer, text, text)',
    'public.cancel_my_subscription(uuid, text)',
    'public.pause_my_subscription(uuid, integer, text)',
    'public.resume_my_subscription(uuid)',
    'public.get_effective_subscription(uuid)',
    'public.get_lifecycle_state(uuid)',
    'public.get_onboarding_status(uuid)',
    'public.get_rides_stats(uuid)',
    'public.get_user_company_id(uuid)',
    'public.has_role(uuid, app_role)',
    'public.is_sales_with_access(uuid, text, text)',
    'public.resolve_intervention(uuid, text, text)',
    'public.should_show_nps_prompt()',
    'public.get_admin_stats()',
    'public.get_admin_api_overview()',
    'public.get_dispatch_driver_suggestions(uuid, double precision, double precision)',
    'public.get_driver_company_id(uuid)'
  ];
BEGIN
  FOREACH fn IN ARRAY user_fns LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
    EXCEPTION WHEN undefined_function THEN
      RAISE NOTICE 'Skipping unknown function: %', fn;
    END;
  END LOOP;
END $$;

-- 6) Storage: drop overly-broad SELECT on tenant-branding
DROP POLICY IF EXISTS "Tenant branding public read" ON storage.objects;

-- 7) Drop the broad driver SELECT policy on company_api_credentials
DROP POLICY IF EXISTS "Drivers can check if their company has API credentials"
  ON public.company_api_credentials;

-- Make the safe view bypass RLS so drivers (with no SELECT on the raw table)
-- can read non-sensitive columns through it.
ALTER VIEW public.company_api_credentials_safe SET (security_invoker = false);
GRANT SELECT ON public.company_api_credentials_safe TO authenticated;

-- 8) Realtime: restrict channel subscriptions to authenticated users whose
-- company_id matches the topic suffix used in the app.
DROP POLICY IF EXISTS "apex_realtime_company_scoped" ON realtime.messages;
CREATE POLICY "apex_realtime_company_scoped"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'platform_admin'::public.app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.company_id IS NOT NULL
        AND (
          realtime.topic() LIKE '%-' || ur.company_id::text
          OR realtime.topic() = 'lifecycle:' || ur.company_id::text
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.user_id = auth.uid()
        AND (
          realtime.topic() LIKE '%-' || d.company_id::text
          OR realtime.topic() = 'lifecycle:' || d.company_id::text
        )
    )
  );
