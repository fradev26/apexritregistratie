
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS subscription_status text,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS last_stripe_sync_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_companies_stripe_customer_id
  ON public.companies (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_companies_subscription_status
  ON public.companies (subscription_status) WHERE subscription_status IS NOT NULL;

-- Webhook event audit + idempotency
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  event_id text PRIMARY KEY,
  type text NOT NULL,
  livemode boolean,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  status text NOT NULL DEFAULT 'received',
  error text,
  company_id uuid,
  customer_id text,
  subscription_id text
);

CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_received
  ON public.stripe_webhook_events (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_status
  ON public.stripe_webhook_events (status);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_company
  ON public.stripe_webhook_events (company_id) WHERE company_id IS NOT NULL;

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Platform admin can read webhook events" ON public.stripe_webhook_events;
CREATE POLICY "Platform admin can read webhook events"
  ON public.stripe_webhook_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

-- Sync run audit
CREATE TABLE IF NOT EXISTS public.stripe_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  companies_checked integer NOT NULL DEFAULT 0,
  companies_updated integer NOT NULL DEFAULT 0,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  triggered_by text NOT NULL DEFAULT 'cron'
);

CREATE INDEX IF NOT EXISTS idx_stripe_sync_runs_started
  ON public.stripe_sync_runs (started_at DESC);

ALTER TABLE public.stripe_sync_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Platform admin can read sync runs" ON public.stripe_sync_runs;
CREATE POLICY "Platform admin can read sync runs"
  ON public.stripe_sync_runs FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));
