
CREATE OR REPLACE FUNCTION public.get_effective_subscription(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
  manual_active boolean := false;
  manual_expired boolean := false;
  stripe_active boolean := false;
  result jsonb;
BEGIN
  SELECT
    id, name, is_internal, subscription_source,
    manual_plan_id, manual_vehicle_count, manual_starts_at, manual_ends_at,
    manual_status, manual_granted_by, manual_reason,
    subscription_status, current_period_end, cancel_at_period_end,
    stripe_subscription_id, billing_plan_name, billing_vehicle_count
  INTO c
  FROM companies
  WHERE id = p_company_id;

  IF c.id IS NULL THEN
    RETURN jsonb_build_object(
      'subscribed', false, 'source', 'none', 'status', null,
      'tier_name', null, 'vehicle_count', null, 'ends_at', null,
      'cancel_at_period_end', false, 'granted_by', null, 'reason', null,
      'conflict', false
    );
  END IF;

  -- Internal account always wins
  IF COALESCE(c.is_internal, false) THEN
    RETURN jsonb_build_object(
      'subscribed', true, 'source', 'internal', 'status', 'active',
      'tier_name', 'Internal', 'vehicle_count', 999, 'ends_at', null,
      'cancel_at_period_end', false, 'granted_by', null, 'reason', null,
      'conflict', false
    );
  END IF;

  -- Evaluate manual
  IF c.subscription_source = 'manual' THEN
    IF COALESCE(c.manual_status, 'active') = 'active'
       AND (c.manual_ends_at IS NULL OR c.manual_ends_at > now())
    THEN
      manual_active := true;
    ELSIF c.manual_ends_at IS NOT NULL AND c.manual_ends_at <= now() THEN
      manual_expired := true;
    END IF;
  END IF;

  -- Evaluate stripe (db-cached fields)
  IF c.stripe_subscription_id IS NOT NULL
     AND c.subscription_status IN ('active', 'trialing', 'past_due')
  THEN
    stripe_active := true;
  END IF;

  IF manual_active THEN
    SELECT name INTO c.billing_plan_name FROM pricing_plans WHERE id = c.manual_plan_id;
    RETURN jsonb_build_object(
      'subscribed', true,
      'source', 'manual',
      'status', 'active',
      'tier_name', COALESCE(c.billing_plan_name, 'Manual'),
      'vehicle_count', c.manual_vehicle_count,
      'ends_at', c.manual_ends_at,
      'cancel_at_period_end', false,
      'granted_by', c.manual_granted_by,
      'reason', c.manual_reason,
      'conflict', stripe_active
    );
  END IF;

  IF manual_expired THEN
    RETURN jsonb_build_object(
      'subscribed', false,
      'source', 'manual',
      'status', 'expired',
      'tier_name', c.billing_plan_name,
      'vehicle_count', c.manual_vehicle_count,
      'ends_at', c.manual_ends_at,
      'cancel_at_period_end', false,
      'granted_by', c.manual_granted_by,
      'reason', c.manual_reason,
      'conflict', false
    );
  END IF;

  IF c.subscription_source = 'stripe' OR stripe_active THEN
    RETURN jsonb_build_object(
      'subscribed', stripe_active,
      'source', 'stripe',
      'status', c.subscription_status,
      'tier_name', c.billing_plan_name,
      'vehicle_count', c.billing_vehicle_count,
      'ends_at', c.current_period_end,
      'cancel_at_period_end', COALESCE(c.cancel_at_period_end, false),
      'granted_by', null,
      'reason', null,
      'conflict', false
    );
  END IF;

  RETURN jsonb_build_object(
    'subscribed', false, 'source', 'none', 'status', null,
    'tier_name', null, 'vehicle_count', null, 'ends_at', null,
    'cancel_at_period_end', false, 'granted_by', null, 'reason', null,
    'conflict', false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_effective_subscription(uuid) TO authenticated, service_role;
