-- Prijsconfiguratie per bedrijf (multi-tenant)
CREATE TABLE public.company_pricing_config (
  id              uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id      uuid NOT NULL,
  start_fee_eur   numeric(6,2) NOT NULL DEFAULT 0,
  price_per_km    numeric(6,2) NOT NULL DEFAULT 0,
  price_per_min   numeric(6,2) NOT NULL DEFAULT 0,
  min_price_eur   numeric(6,2) NOT NULL DEFAULT 0,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pricing_start_fee_range CHECK (start_fee_eur  >= 0 AND start_fee_eur  <= 9999),
  CONSTRAINT pricing_per_km_range    CHECK (price_per_km   >= 0 AND price_per_km   <= 9999),
  CONSTRAINT pricing_per_min_range   CHECK (price_per_min  >= 0 AND price_per_min  <= 9999),
  CONSTRAINT pricing_min_price_range CHECK (min_price_eur  >= 0 AND min_price_eur  <= 9999)
);

-- Exact 1 actieve config per bedrijf
CREATE UNIQUE INDEX ux_pricing_active_per_company
  ON public.company_pricing_config (company_id) WHERE is_active = true;

CREATE INDEX idx_pricing_company ON public.company_pricing_config (company_id);

-- updated_at automatisch bijhouden
CREATE TRIGGER trg_pricing_set_updated_at
  BEFORE UPDATE ON public.company_pricing_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.company_pricing_config ENABLE ROW LEVEL SECURITY;

-- Managers + drivers van eigen company kunnen lezen; admins overal
CREATE POLICY "View pricing for own company"
  ON public.company_pricing_config
  FOR SELECT
  TO authenticated
  USING (
    company_id = public.get_user_company_id(auth.uid())
    OR company_id = public.get_driver_company_id(auth.uid())
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

-- Alleen managers van eigen company + admins kunnen wijzigen
CREATE POLICY "Managers insert pricing"
  ON public.company_pricing_config
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.has_role(auth.uid(), 'company_manager'::app_role)
      AND company_id = public.get_user_company_id(auth.uid()))
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );

CREATE POLICY "Managers update pricing"
  ON public.company_pricing_config
  FOR UPDATE
  TO authenticated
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

CREATE POLICY "Managers delete pricing"
  ON public.company_pricing_config
  FOR DELETE
  TO authenticated
  USING (
    (public.has_role(auth.uid(), 'company_manager'::app_role)
      AND company_id = public.get_user_company_id(auth.uid()))
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  );