ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS billing_plan_name text,
  ADD COLUMN IF NOT EXISTS billing_vehicle_count integer,
  ADD COLUMN IF NOT EXISTS billing_price_per_unit numeric(10,2),
  ADD COLUMN IF NOT EXISTS billing_mrr numeric(10,2),
  ADD COLUMN IF NOT EXISTS billing_cycle text,
  ADD COLUMN IF NOT EXISTS billing_activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text;

-- Backfill bestaande companies met geselecteerd plan
UPDATE public.companies c
SET 
  billing_plan_name = pp.name,
  billing_vehicle_count = COALESCE(c.estimated_vehicles, pp.min_vehicles),
  billing_price_per_unit = pp.price_per_vehicle,
  billing_mrr = COALESCE(c.estimated_vehicles, pp.min_vehicles) * pp.price_per_vehicle,
  billing_cycle = 'monthly',
  billing_activated_at = COALESCE(c.plan_selected_at, c.created_at)
FROM public.pricing_plans pp
WHERE c.selected_plan_id = pp.id
  AND c.billing_mrr IS NULL;

CREATE INDEX IF NOT EXISTS idx_companies_billing_mrr ON public.companies(billing_mrr) WHERE billing_mrr IS NOT NULL;