
CREATE TABLE public.sepa_mandates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  mandate_reference TEXT NOT NULL UNIQUE,
  billit_mandate_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending_activation' CHECK (status IN ('pending_activation','active','revoked','failed')),
  mandate_type TEXT NOT NULL DEFAULT 'SEPA_CORE',
  iban TEXT NOT NULL,
  bic TEXT,
  account_holder_name TEXT NOT NULL,
  account_country TEXT NOT NULL DEFAULT 'BE',
  company_name_snapshot TEXT,
  source TEXT NOT NULL DEFAULT 'apex_onboarding_ui' CHECK (source IN ('apex_onboarding_ui','apex_settings_ui','admin')),
  consent_ip TEXT,
  consent_user_agent TEXT,
  signed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_sepa_mandates_one_active_per_company
  ON public.sepa_mandates(company_id) WHERE status = 'active';
CREATE INDEX idx_sepa_mandates_company ON public.sepa_mandates(company_id);

GRANT SELECT, INSERT, UPDATE ON public.sepa_mandates TO authenticated;
GRANT ALL ON public.sepa_mandates TO service_role;

ALTER TABLE public.sepa_mandates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers view own company mandates"
  ON public.sepa_mandates FOR SELECT TO authenticated
  USING (
    company_id IN (
      SELECT company_id FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'company_manager'::app_role
    )
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE POLICY "Managers create own company mandates"
  ON public.sepa_mandates FOR INSERT TO authenticated
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'company_manager'::app_role
    )
  );

CREATE POLICY "Managers update own company mandates"
  ON public.sepa_mandates FOR UPDATE TO authenticated
  USING (
    company_id IN (
      SELECT company_id FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'company_manager'::app_role
    )
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE TRIGGER trg_sepa_mandates_updated_at
  BEFORE UPDATE ON public.sepa_mandates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.manual_invoices
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'manual'
    CHECK (payment_method IN ('manual','sepa_direct_debit')),
  ADD COLUMN IF NOT EXISTS sepa_mandate_id UUID REFERENCES public.sepa_mandates(id) ON DELETE SET NULL;
