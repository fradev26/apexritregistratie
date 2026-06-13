ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS trial_notification_sent_at TIMESTAMPTZ NULL;
ALTER TABLE public.manual_invoices ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ NULL;
CREATE INDEX IF NOT EXISTS idx_subscriptions_trial_pending ON public.subscriptions (started_at) WHERE trial_notification_sent_at IS NULL AND status = 'active';
CREATE INDEX IF NOT EXISTS idx_manual_invoices_reminder_pending ON public.manual_invoices (created_at) WHERE reminder_sent_at IS NULL AND billing_cycle = 'monthly';