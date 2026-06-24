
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
  v_vat text;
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
  v_has_billing_address boolean;
BEGIN
  SELECT name, kbo_number, btw_number, exploitatievergunning_nummer, is_internal,
         tour_dismissed, contact_email, onboarding_completed_at
  INTO v_name, v_kbo, v_vat, v_exploitatie, v_is_internal,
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

  -- Minimal billing address required for valid B2B invoice (EU + Billit):
  -- address_line1, postal_code, city, country. Billing email falls back to
  -- companies.contact_email when not overridden.
  SELECT EXISTS(
    SELECT 1 FROM company_billing_details cbd
    WHERE cbd.company_id = p_company_id
      AND COALESCE(NULLIF(trim(cbd.address_line1), ''), NULL) IS NOT NULL
      AND COALESCE(NULLIF(trim(cbd.postal_code), ''), NULL) IS NOT NULL
      AND COALESCE(NULLIF(trim(cbd.city), ''), NULL) IS NOT NULL
      AND COALESCE(NULLIF(trim(cbd.country), ''), NULL) IS NOT NULL
      AND (
        COALESCE(NULLIF(trim(cbd.billing_email), ''), NULL) IS NOT NULL
        OR COALESCE(NULLIF(trim(v_contact_email), ''), NULL) IS NOT NULL
      )
  ) INTO v_has_billing_address;

  SELECT json_build_object(
    'company_name', v_name,
    'has_name', v_name IS NOT NULL AND v_name != '',
    'has_kbo', v_kbo IS NOT NULL AND v_kbo != '',
    'has_vat', v_vat IS NOT NULL AND v_vat != '',
    'has_exploitatie', v_exploitatie IS NOT NULL AND v_exploitatie != '',
    'is_internal', COALESCE(v_is_internal, false),
    'tour_dismissed', COALESCE(v_tour_dismissed, false),
    'contact_email', v_contact_email,
    'onboarding_completed_at', v_onboarding_completed_at,
    'vehicle_count', v_vehicle_count,
    'driver_with_login_count', v_driver_with_login_count,
    'has_chiron_test', v_has_chiron_test,
    'has_chiron_production', v_has_chiron_production,
    'has_sepa_mandate', v_has_sepa_mandate,
    'has_billing_address', v_has_billing_address
  ) INTO result;

  RETURN result;
END;
$function$;
