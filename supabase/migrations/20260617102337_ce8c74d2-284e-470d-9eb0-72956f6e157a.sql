
-- ============================================
-- Sprint 2: Feedback infrastructure
-- ============================================

-- 1. user_feedback
CREATE TABLE IF NOT EXISTS public.user_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  feedback_type text NOT NULL CHECK (feedback_type IN ('nps','csat','feature_request','bug')),
  score integer CHECK (score IS NULL OR (score >= 0 AND score <= 10)),
  comment text,
  route text,
  context jsonb DEFAULT '{}'::jsonb,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.user_feedback TO authenticated;
GRANT UPDATE ON public.user_feedback TO authenticated;
GRANT ALL ON public.user_feedback TO service_role;

ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own feedback"
  ON public.user_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers can view own company feedback"
  ON public.user_feedback FOR SELECT TO authenticated
  USING (
    company_id IS NOT NULL
    AND public.get_user_company_id(auth.uid()) = company_id
    AND public.has_role(auth.uid(), 'company_manager'::app_role)
  );

CREATE POLICY "Users can view own feedback"
  ON public.user_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all feedback"
  ON public.user_feedback FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Admins can update feedback"
  ON public.user_feedback FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_user_feedback_company ON public.user_feedback(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_feedback_type ON public.user_feedback(feedback_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_feedback_user ON public.user_feedback(user_id, feedback_type, created_at DESC);

-- 2. ux_events
CREATE TABLE IF NOT EXISTS public.ux_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  event_name text NOT NULL,
  route text,
  session_id text,
  payload jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.ux_events TO authenticated;
GRANT SELECT ON public.ux_events TO authenticated;
GRANT ALL ON public.ux_events TO service_role;

ALTER TABLE public.ux_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own ux events"
  ON public.ux_events FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (company_id IS NULL OR public.get_user_company_id(auth.uid()) = company_id)
  );

CREATE POLICY "Admins can read ux events"
  ON public.ux_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_ux_events_company ON public.ux_events(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ux_events_event ON public.ux_events(event_name, created_at DESC);

-- 3. feedback_prompts_state
CREATE TABLE IF NOT EXISTS public.feedback_prompts_state (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  last_nps_shown_at timestamptz,
  last_nps_answered_at timestamptz,
  last_csat_shown_at timestamptz,
  nps_dismissed_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.feedback_prompts_state TO authenticated;
GRANT ALL ON public.feedback_prompts_state TO service_role;

ALTER TABLE public.feedback_prompts_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own prompt state"
  ON public.feedback_prompts_state FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 4. should_show_nps_prompt
CREATE OR REPLACE FUNCTION public.should_show_nps_prompt()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_company_id uuid;
  v_onboarding_done timestamptz;
  v_last_shown timestamptz;
  v_last_answered timestamptz;
  v_dismiss_count int;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('show', false);
  END IF;

  v_company_id := public.get_user_company_id(v_user);
  IF v_company_id IS NULL THEN
    RETURN jsonb_build_object('show', false);
  END IF;

  SELECT onboarding_completed_at INTO v_onboarding_done
  FROM public.companies WHERE id = v_company_id;

  IF v_onboarding_done IS NULL OR v_onboarding_done > now() - interval '30 days' THEN
    RETURN jsonb_build_object('show', false);
  END IF;

  SELECT last_nps_shown_at, last_nps_answered_at, nps_dismissed_count
  INTO v_last_shown, v_last_answered, v_dismiss_count
  FROM public.feedback_prompts_state WHERE user_id = v_user;

  -- Already answered in last 90 days
  IF v_last_answered IS NOT NULL AND v_last_answered > now() - interval '90 days' THEN
    RETURN jsonb_build_object('show', false);
  END IF;

  -- Recently dismissed: respect cool-off (7 days × dismiss count, max 30)
  IF v_last_shown IS NOT NULL AND v_last_shown > now() - (
    LEAST(COALESCE(v_dismiss_count, 0) * 7, 30) || ' days'
  )::interval THEN
    RETURN jsonb_build_object('show', false);
  END IF;

  RETURN jsonb_build_object('show', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.should_show_nps_prompt() TO authenticated;

-- 5. get_voice_of_customer_stats — admin aggregate
CREATE OR REPLACE FUNCTION public.get_voice_of_customer_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nps_30d jsonb;
  v_nps_trend jsonb;
  v_csat jsonb;
  v_cancel_reasons jsonb;
  v_feature_requests jsonb;
  v_bugs jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'platform_admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- NPS 30d: % promoters (9-10), passives (7-8), detractors (0-6) → NPS = %prom - %det
  WITH nps AS (
    SELECT score FROM public.user_feedback
    WHERE feedback_type = 'nps' AND created_at > now() - interval '30 days' AND score IS NOT NULL
  )
  SELECT jsonb_build_object(
    'count', COUNT(*),
    'promoters', COUNT(*) FILTER (WHERE score >= 9),
    'passives', COUNT(*) FILTER (WHERE score BETWEEN 7 AND 8),
    'detractors', COUNT(*) FILTER (WHERE score <= 6),
    'score', CASE WHEN COUNT(*) > 0 THEN
      ROUND(
        100.0 * COUNT(*) FILTER (WHERE score >= 9) / COUNT(*)
        - 100.0 * COUNT(*) FILTER (WHERE score <= 6) / COUNT(*)
      )
    ELSE NULL END
  ) INTO v_nps_30d FROM nps;

  -- NPS trend last 6 months bucketed
  SELECT COALESCE(jsonb_agg(jsonb_build_object('month', m, 'score', score, 'count', n) ORDER BY m), '[]'::jsonb)
  INTO v_nps_trend
  FROM (
    SELECT
      date_trunc('month', created_at)::date AS m,
      COUNT(*) AS n,
      ROUND(
        100.0 * COUNT(*) FILTER (WHERE score >= 9) / NULLIF(COUNT(*), 0)
        - 100.0 * COUNT(*) FILTER (WHERE score <= 6) / NULLIF(COUNT(*), 0)
      ) AS score
    FROM public.user_feedback
    WHERE feedback_type = 'nps' AND created_at > now() - interval '6 months' AND score IS NOT NULL
    GROUP BY 1
  ) sub;

  -- CSAT 30d: avg score 1-5
  WITH csat AS (
    SELECT score FROM public.user_feedback
    WHERE feedback_type = 'csat' AND created_at > now() - interval '30 days' AND score IS NOT NULL
  )
  SELECT jsonb_build_object(
    'count', COUNT(*),
    'avg', ROUND(AVG(score)::numeric, 2),
    'percent_satisfied', CASE WHEN COUNT(*) > 0 THEN
      ROUND(100.0 * COUNT(*) FILTER (WHERE score >= 4) / COUNT(*))
    ELSE NULL END
  ) INTO v_csat FROM csat;

  -- Top cancel reasons last 90d
  SELECT COALESCE(jsonb_agg(jsonb_build_object('reason', reason_code, 'count', n) ORDER BY n DESC), '[]'::jsonb)
  INTO v_cancel_reasons
  FROM (
    SELECT reason_code, COUNT(*) AS n
    FROM public.cancellation_reasons
    WHERE created_at > now() - interval '90 days'
    GROUP BY reason_code
  ) sub;

  -- Feature requests last 90d
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'comment', comment, 'company_id', company_id,
    'created_at', created_at
  ) ORDER BY created_at DESC), '[]'::jsonb)
  INTO v_feature_requests
  FROM (
    SELECT id, comment, company_id, created_at
    FROM public.user_feedback
    WHERE feedback_type = 'feature_request' AND created_at > now() - interval '90 days'
    ORDER BY created_at DESC LIMIT 50
  ) sub;

  -- Recent bugs (open)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'comment', comment, 'route', route, 'company_id', company_id,
    'created_at', created_at, 'resolved', resolved
  ) ORDER BY created_at DESC), '[]'::jsonb)
  INTO v_bugs
  FROM (
    SELECT id, comment, route, company_id, created_at, resolved
    FROM public.user_feedback
    WHERE feedback_type = 'bug' AND created_at > now() - interval '90 days'
    ORDER BY resolved ASC, created_at DESC LIMIT 50
  ) sub;

  RETURN jsonb_build_object(
    'nps_30d', v_nps_30d,
    'nps_trend', v_nps_trend,
    'csat_30d', v_csat,
    'cancel_reasons', v_cancel_reasons,
    'feature_requests', v_feature_requests,
    'bugs', v_bugs
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_voice_of_customer_stats() TO authenticated;
