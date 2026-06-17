
-- ============================================
-- Sprint 1: Retentie-cancel-flow
-- ============================================

-- 1. cancellation_reasons table
CREATE TABLE IF NOT EXISTS public.cancellation_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason_code text NOT NULL CHECK (reason_code IN (
    'too_expensive','too_few_rides','technical_issues',
    'missing_feature','switching_competitor','business_closed','other'
  )),
  comment text,
  contact_consent boolean NOT NULL DEFAULT false,
  offer_shown text,
  offer_accepted boolean NOT NULL DEFAULT false,
  accepted_offer_type text,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.cancellation_reasons TO authenticated;
GRANT ALL ON public.cancellation_reasons TO service_role;

ALTER TABLE public.cancellation_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers can insert own company cancellation reasons"
  ON public.cancellation_reasons FOR INSERT TO authenticated
  WITH CHECK (
    public.get_user_company_id(auth.uid()) = company_id
    AND public.has_role(auth.uid(), 'company_manager'::app_role)
  );

CREATE POLICY "Managers can view own company cancellation reasons"
  ON public.cancellation_reasons FOR SELECT TO authenticated
  USING (
    public.get_user_company_id(auth.uid()) = company_id
    AND public.has_role(auth.uid(), 'company_manager'::app_role)
  );

CREATE POLICY "Admins can view all cancellation reasons"
  ON public.cancellation_reasons FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_cancellation_reasons_company ON public.cancellation_reasons(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cancellation_reasons_reason ON public.cancellation_reasons(reason_code, created_at DESC);

-- 2. pause_my_subscription (self-service variant)
CREATE OR REPLACE FUNCTION public.pause_my_subscription(_company_id uuid, _months integer, _reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_count int;
  v_before jsonb;
  v_resume timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF NOT (
    public.get_user_company_id(v_user) = _company_id
    AND public.has_role(v_user, 'company_manager'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _months NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'invalid_duration';
  END IF;

  v_resume := now() + (_months || ' months')::interval;

  SELECT to_jsonb(s.*) INTO v_before
  FROM public.subscriptions s
  WHERE s.company_id = _company_id AND s.status = 'active'
  LIMIT 1;

  UPDATE public.subscriptions
  SET status = 'paused',
      paused_at = now(),
      resumed_at = v_resume
  WHERE company_id = _company_id AND status = 'active';

  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_active_subscription');
  END IF;

  UPDATE public.companies
  SET subscription_source = 'none',
      manual_status = 'paused',
      updated_at = now()
  WHERE id = _company_id;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (
    _company_id, v_user, 'user_self_pause', v_before,
    jsonb_build_object('months', _months, 'resume_at', v_resume),
    COALESCE(_reason, 'user_self_pause')
  );

  RETURN jsonb_build_object('ok', true, 'resume_at', v_resume);
END;
$$;

GRANT EXECUTE ON FUNCTION public.pause_my_subscription(uuid, integer, text) TO authenticated;

-- 3. apply_retention_offer — logs accepted offer
CREATE OR REPLACE FUNCTION public.apply_retention_offer(
  _company_id uuid,
  _offer_type text,
  _payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF NOT (
    public.get_user_company_id(v_user) = _company_id
    AND public.has_role(v_user, 'company_manager'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _offer_type NOT IN ('annual_50','downgrade','support_call','temporary_discount','pause') THEN
    RAISE EXCEPTION 'invalid_offer_type';
  END IF;

  INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
  VALUES (
    _company_id, v_user, 'retention_offer_' || _offer_type,
    NULL, _payload, 'retention_accepted'
  );

  RETURN jsonb_build_object('ok', true, 'offer_type', _offer_type);
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_retention_offer(uuid, text, jsonb) TO authenticated;

-- 4. auto_resume_expired_pauses — for daily cron
CREATE OR REPLACE FUNCTION public.auto_resume_expired_pauses()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int := 0;
  r RECORD;
BEGIN
  FOR r IN
    SELECT s.company_id
    FROM public.subscriptions s
    WHERE s.status = 'paused'
      AND s.resumed_at IS NOT NULL
      AND s.resumed_at <= now()
  LOOP
    UPDATE public.subscriptions
    SET status = 'active',
        resumed_at = now()
    WHERE company_id = r.company_id AND status = 'paused';

    UPDATE public.companies
    SET subscription_source = 'manual',
        manual_status = 'active',
        updated_at = now()
    WHERE id = r.company_id;

    INSERT INTO public.manual_subscription_audit (company_id, admin_id, action, before, after, reason)
    VALUES (r.company_id, NULL, 'auto_resume', NULL, NULL, 'pause_period_expired');

    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('resumed_count', v_count);
END;
$$;
