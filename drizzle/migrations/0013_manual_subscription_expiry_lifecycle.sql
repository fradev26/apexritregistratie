CREATE OR REPLACE FUNCTION public.expire_manual_subscriptions()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  WITH expired AS (
    UPDATE public.companies SET
      manual_status = 'expired',
      subscription_source = CASE WHEN stripe_subscription_id IS NOT NULL AND subscription_status IN ('active','trialing','past_due') THEN 'stripe' ELSE 'none' END,
      lifecycle_state = CASE WHEN is_internal OR is_demo OR (stripe_subscription_id IS NOT NULL AND subscription_status IN ('active','trialing','past_due')) THEN lifecycle_state ELSE 'cancelled'::public.company_lifecycle_state END,
      updated_at = now()
    WHERE subscription_source = 'manual' AND manual_status = 'active'
      AND manual_ends_at IS NOT NULL AND manual_ends_at <= now()
    RETURNING id
  ) SELECT count(*) INTO v_count FROM expired;
  RETURN v_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.expire_manual_subscriptions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_manual_subscriptions() TO service_role;