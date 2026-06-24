
CREATE OR REPLACE FUNCTION public.apply_stripe_subscription(_company_id uuid, _patch jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_sub_status text;
  v_new_lifecycle text;
  v_new_payment_status text;
  v_plan_name text;
  v_plan_id uuid;
  v_vehicle_count int;
  v_billing_cycle text;
  v_existing_sub_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('stripe:' || _company_id::text));

  v_sub_status := _patch->>'subscription_status';
  v_plan_name := NULLIF(_patch->>'billing_plan_name','');
  v_vehicle_count := NULLIF(_patch->>'billing_vehicle_count','')::int;
  v_billing_cycle := COALESCE(NULLIF(_patch->>'billing_cycle',''), 'monthly');

  IF v_sub_status IN ('active','trialing') THEN
    v_new_lifecycle := 'active_paid_subscription';
    v_new_payment_status := 'ok';
  ELSIF v_sub_status = 'past_due' THEN
    v_new_lifecycle := NULL;
    v_new_payment_status := 'past_due';
  ELSIF v_sub_status IN ('canceled','cancelled','unpaid','incomplete_expired') THEN
    v_new_lifecycle := 'cancelled';
    v_new_payment_status := NULL;
  ELSE
    v_new_lifecycle := NULL;
    v_new_payment_status := NULL;
  END IF;

  UPDATE public.companies SET
    status                  = COALESCE((_patch->>'status')::entity_status, status),
    subscription_status     = COALESCE(v_sub_status, subscription_status),
    stripe_subscription_id  = CASE WHEN _patch ? 'stripe_subscription_id' THEN NULLIF(_patch->>'stripe_subscription_id','') ELSE stripe_subscription_id END,
    stripe_customer_id      = COALESCE(NULLIF(_patch->>'stripe_customer_id',''), stripe_customer_id),
    cancel_at_period_end    = COALESCE((_patch->>'cancel_at_period_end')::boolean, cancel_at_period_end),
    current_period_end      = CASE WHEN _patch ? 'current_period_end' THEN NULLIF(_patch->>'current_period_end','')::timestamptz ELSE current_period_end END,
    billing_plan_name       = CASE WHEN _patch ? 'billing_plan_name' THEN NULLIF(_patch->>'billing_plan_name','') ELSE billing_plan_name END,
    billing_vehicle_count   = CASE WHEN _patch ? 'billing_vehicle_count' THEN NULLIF(_patch->>'billing_vehicle_count','')::int ELSE billing_vehicle_count END,
    billing_price_per_unit  = CASE WHEN _patch ? 'billing_price_per_unit' THEN NULLIF(_patch->>'billing_price_per_unit','')::numeric ELSE billing_price_per_unit END,
    billing_mrr             = CASE WHEN _patch ? 'billing_mrr' THEN NULLIF(_patch->>'billing_mrr','')::numeric ELSE billing_mrr END,
    billing_cycle           = CASE WHEN _patch ? 'billing_cycle' THEN NULLIF(_patch->>'billing_cycle','') ELSE billing_cycle END,
    billing_activated_at    = CASE WHEN _patch ? 'billing_activated_at' THEN NULLIF(_patch->>'billing_activated_at','')::timestamptz ELSE billing_activated_at END,
    last_stripe_sync_at     = COALESCE(NULLIF(_patch->>'last_stripe_sync_at','')::timestamptz, now()),
    lifecycle_state         = COALESCE(v_new_lifecycle::company_lifecycle_state, lifecycle_state),
    payment_status          = COALESCE(v_new_payment_status, payment_status),
    billing_blocker_reason  = CASE WHEN v_new_lifecycle = 'active_paid_subscription' THEN NULL ELSE billing_blocker_reason END,
    subscription_source     = CASE WHEN v_new_lifecycle = 'active_paid_subscription' THEN COALESCE(subscription_source,'stripe') ELSE subscription_source END,
    updated_at              = now()
  WHERE id = _company_id;

  IF v_sub_status IN ('active','trialing') AND v_vehicle_count IS NOT NULL THEN
    -- Resolve plan: exact match, then strip leading 'APEX ' prefix
    SELECT id INTO v_plan_id
    FROM public.pricing_plans
    WHERE is_active = true
      AND (
        name = v_plan_name
        OR name = regexp_replace(COALESCE(v_plan_name,''), '^APEX\s+', '')
        OR ('APEX ' || name) = v_plan_name
      )
    ORDER BY (name = v_plan_name) DESC
    LIMIT 1;

    IF v_plan_id IS NOT NULL THEN
      SELECT id INTO v_existing_sub_id
      FROM public.subscriptions
      WHERE company_id = _company_id AND status = 'active'
      LIMIT 1;

      IF v_existing_sub_id IS NOT NULL THEN
        UPDATE public.subscriptions SET
          plan_id = v_plan_id,
          vehicle_count = v_vehicle_count,
          billing_cycle = v_billing_cycle,
          updated_at = now()
        WHERE id = v_existing_sub_id;
      ELSE
        INSERT INTO public.subscriptions (
          company_id, plan_id, vehicle_count, billing_cycle, status,
          terms_accepted_at, started_at
        ) VALUES (
          _company_id, v_plan_id, v_vehicle_count, v_billing_cycle, 'active',
          now(), now()
        );
      END IF;

      INSERT INTO public.subscription_activations (
        company_id, plan_id, plan_name, vehicle_count, billing_cycle,
        source, metadata
      )
      SELECT _company_id, v_plan_id, v_plan_name, v_vehicle_count, v_billing_cycle,
             'stripe_checkout', jsonb_build_object('stripe_subscription_id', _patch->>'stripe_subscription_id')
      WHERE NOT EXISTS (
        SELECT 1 FROM public.subscription_activations
        WHERE company_id = _company_id
          AND source = 'stripe_checkout'
          AND metadata->>'stripe_subscription_id' = _patch->>'stripe_subscription_id'
      );
    END IF;
  END IF;

  IF v_sub_status IN ('canceled','cancelled','unpaid','incomplete_expired') THEN
    UPDATE public.subscriptions
    SET status = 'cancelled', cancelled_at = now(), cancelled_reason = COALESCE(cancelled_reason, 'stripe_' || v_sub_status)
    WHERE company_id = _company_id AND status = 'active';
  END IF;
END;
$function$;

-- Backfill: existing companies with active/trialing Stripe but stale lifecycle
DO $backfill$
DECLARE
  r RECORD;
  v_plan_id uuid;
BEGIN
  FOR r IN
    SELECT id, billing_plan_name, billing_vehicle_count, COALESCE(billing_cycle,'monthly') AS billing_cycle,
           stripe_subscription_id
    FROM public.companies
    WHERE subscription_status IN ('active','trialing')
      AND stripe_subscription_id IS NOT NULL
      AND (lifecycle_state IS DISTINCT FROM 'active_paid_subscription'
           OR NOT EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.company_id = companies.id AND s.status = 'active'))
  LOOP
    UPDATE public.companies
    SET lifecycle_state = 'active_paid_subscription',
        payment_status = COALESCE(payment_status, 'ok'),
        subscription_source = COALESCE(subscription_source, 'stripe'),
        billing_blocker_reason = NULL,
        updated_at = now()
    WHERE id = r.id;

    IF r.billing_vehicle_count IS NOT NULL THEN
      SELECT id INTO v_plan_id
      FROM public.pricing_plans
      WHERE is_active = true
        AND (
          name = r.billing_plan_name
          OR name = regexp_replace(COALESCE(r.billing_plan_name,''), '^APEX\s+', '')
          OR ('APEX ' || name) = r.billing_plan_name
        )
      ORDER BY (name = r.billing_plan_name) DESC
      LIMIT 1;

      IF v_plan_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.subscriptions s WHERE s.company_id = r.id AND s.status = 'active'
      ) THEN
        INSERT INTO public.subscriptions (
          company_id, plan_id, vehicle_count, billing_cycle, status,
          terms_accepted_at, started_at
        ) VALUES (
          r.id, v_plan_id, r.billing_vehicle_count, r.billing_cycle, 'active',
          now(), now()
        );
      END IF;
    END IF;
  END LOOP;
END;
$backfill$;
