
-- Fase 1: Stripe-koppeling + 7-day trial + Peppol B2B-facturatie
-- Schema-uitbreiding voor companies + nieuwe stripe_invoices tabel

-- 1. Uitbreiden companies met facturatie/Peppol-gegevens
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS billing_email text,
  ADD COLUMN IF NOT EXISTS vat_number text,
  ADD COLUMN IF NOT EXISTS peppol_participant_id text,
  ADD COLUMN IF NOT EXISTS billing_address_line1 text,
  ADD COLUMN IF NOT EXISTS billing_address_line2 text,
  ADD COLUMN IF NOT EXISTS billing_postal_code text,
  ADD COLUMN IF NOT EXISTS billing_city text,
  ADD COLUMN IF NOT EXISTS billing_country text DEFAULT 'BE',
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS requires_payment_method boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS vat_validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS vat_valid boolean;

-- 2. Grandfathering: alle bestaande companies blijven op manuele facturatie
UPDATE public.companies SET requires_payment_method = false WHERE created_at < now();

-- 3. Auto-fill peppol_participant_id vanuit KBO waar mogelijk (format 0208:KBO zonder punten/spaties)
UPDATE public.companies
SET peppol_participant_id = '0208:' || regexp_replace(kbo_number, '[^0-9]', '', 'g')
WHERE kbo_number IS NOT NULL
  AND peppol_participant_id IS NULL
  AND length(regexp_replace(kbo_number, '[^0-9]', '', 'g')) = 10;

-- 4. Nieuwe stripe_invoices tabel voor audit + Peppol-tracking
CREATE TABLE IF NOT EXISTS public.stripe_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  stripe_invoice_id text NOT NULL UNIQUE,
  stripe_subscription_id text,
  stripe_customer_id text,
  invoice_number text,
  amount_total numeric(10,2),
  amount_tax numeric(10,2),
  currency text DEFAULT 'EUR',
  status text NOT NULL,
  invoice_pdf_url text,
  hosted_invoice_url text,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  peppol_status text DEFAULT 'pending',
  peppol_sent_at timestamptz,
  peppol_message_id text,
  peppol_error text,
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.stripe_invoices TO authenticated;
GRANT ALL ON public.stripe_invoices TO service_role;

ALTER TABLE public.stripe_invoices ENABLE ROW LEVEL SECURITY;

-- Managers van het bedrijf mogen hun eigen facturen zien
CREATE POLICY "Managers view own company invoices"
ON public.stripe_invoices FOR SELECT
TO authenticated
USING (
  public.get_user_company_id(auth.uid()) = company_id
  AND public.has_role(auth.uid(), 'company_manager'::app_role)
);

-- Platform admins zien alles
CREATE POLICY "Platform admins view all invoices"
ON public.stripe_invoices FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

-- Restrictive: alleen service_role mag INSERT/UPDATE/DELETE (via stripe-webhook edge function)
CREATE POLICY "Block client writes on stripe_invoices"
ON public.stripe_invoices AS RESTRICTIVE
FOR ALL TO authenticated
USING (false) WITH CHECK (false);

-- Indices voor performance
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_company ON public.stripe_invoices(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_peppol_pending ON public.stripe_invoices(peppol_status) WHERE peppol_status IN ('pending', 'failed');

-- updated_at trigger
CREATE TRIGGER update_stripe_invoices_updated_at
BEFORE UPDATE ON public.stripe_invoices
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
