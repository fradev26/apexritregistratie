
-- 1) companies.default_payment_method
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS default_payment_method TEXT NOT NULL DEFAULT 'sepa_direct_debit'
  CHECK (default_payment_method IN ('manual','sepa_direct_debit'));

-- Existing companies start as manual until they activate their mandate
UPDATE public.companies SET default_payment_method = 'manual' WHERE created_at < now();

-- 2) Trigger to copy company default onto new manual_invoices when caller did not specify
CREATE OR REPLACE FUNCTION public.set_invoice_payment_method_default()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_default TEXT;
BEGIN
  IF NEW.payment_method IS NULL OR NEW.payment_method = 'manual' THEN
    SELECT default_payment_method INTO v_default FROM public.companies WHERE id = NEW.company_id;
    IF v_default IS NOT NULL THEN
      NEW.payment_method := v_default;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_invoice_payment_method_default ON public.manual_invoices;
CREATE TRIGGER trg_set_invoice_payment_method_default
  BEFORE INSERT ON public.manual_invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_invoice_payment_method_default();

-- 3) Extend get_onboarding_status with has_sepa_mandate
CREATE OR REPLACE FUNCTION public.get_onboarding_status(p_company_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result JSON;
  v_name text;
  v_kbo text;
  v_exploitatie text;
  v_is_internal boolean;
  v_tour_dismissed boolean;
  v_contact_email text;
  v_onboarding_completed_at timestamptz;
  v_vehicle_count integer;
  v_driver_with_login_count integer;
  v_has_chiron_test boolean;
  v_has_chiron_production boolean;
  v_has_sepa_mandate boolean;
BEGIN
  SELECT name, kbo_number, exploitatievergunning_nummer, is_internal,
         tour_dismissed, contact_email, onboarding_completed_at
  INTO v_name, v_kbo, v_exploitatie, v_is_internal,
       v_tour_dismissed, v_contact_email, v_onboarding_completed_at
  FROM companies WHERE id = p_company_id;

  SELECT COUNT(*) INTO v_vehicle_count FROM vehicles WHERE company_id = p_company_id;
  SELECT COUNT(*) INTO v_driver_with_login_count FROM drivers WHERE company_id = p_company_id AND user_id IS NOT NULL;

  SELECT EXISTS(
    SELECT 1 FROM company_api_credentials
    WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true
      AND environment IN ('test','production')
  ) INTO v_has_chiron_test;

  SELECT EXISTS(
    SELECT 1 FROM company_api_credentials
    WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true AND environment = 'production'
  ) INTO v_has_chiron_production;

  SELECT EXISTS(
    SELECT 1 FROM sepa_mandates WHERE company_id = p_company_id AND status = 'active'
  ) INTO v_has_sepa_mandate;

  SELECT json_build_object(
    'company_name', v_name,
    'has_name', v_name IS NOT NULL AND v_name != '',
    'has_kbo', v_kbo IS NOT NULL AND v_kbo != '',
    'has_exploitatie', v_exploitatie IS NOT NULL AND v_exploitatie != '',
    'is_internal', COALESCE(v_is_internal, false),
    'tour_dismissed', COALESCE(v_tour_dismissed, false),
    'contact_email', v_contact_email,
    'onboarding_completed_at', v_onboarding_completed_at,
    'vehicle_count', v_vehicle_count,
    'driver_with_login_count', v_driver_with_login_count,
    'has_chiron_test', v_has_chiron_test,
    'has_chiron_production', v_has_chiron_production,
    'has_sepa_mandate', v_has_sepa_mandate
  ) INTO result;

  RETURN result;
END;
$function$;
