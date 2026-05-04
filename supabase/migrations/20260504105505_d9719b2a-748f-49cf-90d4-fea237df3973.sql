-- Tabel met facturatiegegevens per bedrijf (1-op-1 met companies)
CREATE TABLE public.company_billing_details (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  vat_number text NULL,
  address_line1 text NOT NULL,
  address_line2 text NULL,
  postal_code text NOT NULL,
  city text NOT NULL,
  country text NOT NULL DEFAULT 'BE',
  billing_email text NOT NULL,
  contact_name text NOT NULL,
  peppol_id text NULL,
  stripe_customer_id text NULL,
  synced_to_stripe_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.company_billing_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers view own billing details"
  ON public.company_billing_details
  FOR SELECT
  USING (
    company_id = public.get_user_company_id(auth.uid())
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE POLICY "Managers insert own billing details"
  ON public.company_billing_details
  FOR INSERT
  WITH CHECK (
    (public.has_role(auth.uid(), 'company_manager'::app_role)
     AND company_id = public.get_user_company_id(auth.uid()))
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE POLICY "Managers update own billing details"
  ON public.company_billing_details
  FOR UPDATE
  USING (
    (public.has_role(auth.uid(), 'company_manager'::app_role)
     AND company_id = public.get_user_company_id(auth.uid()))
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'company_manager'::app_role)
     AND company_id = public.get_user_company_id(auth.uid()))
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE TRIGGER trg_company_billing_details_updated_at
  BEFORE UPDATE ON public.company_billing_details
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_company_billing_details_stripe_customer
  ON public.company_billing_details(stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;