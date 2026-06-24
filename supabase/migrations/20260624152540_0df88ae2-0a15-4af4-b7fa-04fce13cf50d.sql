
-- 1. Add Billit/Peppol tracking columns to manual_invoices
ALTER TABLE public.manual_invoices
  ADD COLUMN IF NOT EXISTS billit_order_id text,
  ADD COLUMN IF NOT EXISTS billit_status text,
  ADD COLUMN IF NOT EXISTS billit_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billit_last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS billit_last_error text,
  ADD COLUMN IF NOT EXISTS peppol_status text,
  ADD COLUMN IF NOT EXISTS peppol_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS peppol_message_id text;

-- 2. Generalize billit_api_calls so it can log both Stripe and manual invoices
ALTER TABLE public.billit_api_calls
  ALTER COLUMN stripe_invoice_id DROP NOT NULL;

ALTER TABLE public.billit_api_calls
  ADD COLUMN IF NOT EXISTS manual_invoice_id uuid REFERENCES public.manual_invoices(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_billit_api_calls_manual_invoice_id
  ON public.billit_api_calls(manual_invoice_id)
  WHERE manual_invoice_id IS NOT NULL;

-- Enforce: exactly one of (stripe_invoice_id, manual_invoice_id) must be set
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'billit_api_calls_one_invoice_ref'
  ) THEN
    ALTER TABLE public.billit_api_calls
      ADD CONSTRAINT billit_api_calls_one_invoice_ref
      CHECK (
        (stripe_invoice_id IS NOT NULL AND manual_invoice_id IS NULL)
        OR (stripe_invoice_id IS NULL AND manual_invoice_id IS NOT NULL)
      ) NOT VALID;
  END IF;
END $$;
