
ALTER TABLE public.subscription_activations
  DROP CONSTRAINT IF EXISTS subscription_activations_source_check;

ALTER TABLE public.subscription_activations
  ADD CONSTRAINT subscription_activations_source_check
  CHECK (source = ANY (ARRAY[
    'api_completion'::text,
    'admin_grant'::text,
    'manual_activation'::text,
    'stripe_checkout'::text,
    'stripe_webhook'::text
  ]));

SELECT public.apply_stripe_subscription(
  '1f810059-b939-4b7c-ac8f-5135bcb9a893'::uuid,
  jsonb_build_object(
    'status', 'active',
    'subscription_status', 'trialing',
    'stripe_subscription_id', 'sub_1TonkVJTaFwog6N10pMDc7tL',
    'stripe_customer_id', 'cus_UoN6PhmlnNdWFt',
    'cancel_at_period_end', false,
    'current_period_end', to_timestamp(1783615561)::text,
    'billing_plan_name', 'APEX Starter',
    'billing_vehicle_count', 1,
    'billing_price_per_unit', 69.95,
    'billing_cycle', 'monthly',
    'billing_mrr', 69.95,
    'billing_activated_at', to_timestamp(1783010761)::text,
    'last_stripe_sync_at', now()::text
  )
);

UPDATE public.companies
SET trial_ends_at = to_timestamp(1783615561),
    updated_at = now()
WHERE id = '1f810059-b939-4b7c-ac8f-5135bcb9a893';
