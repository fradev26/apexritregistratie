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
BEGIN
  SELECT name, kbo_number, exploitatievergunning_nummer, is_internal,
         tour_dismissed, contact_email, onboarding_completed_at
  INTO v_name, v_kbo, v_exploitatie, v_is_internal,
       v_tour_dismissed, v_contact_email, v_onboarding_completed_at
  FROM companies
  WHERE id = p_company_id;

  SELECT COUNT(*) INTO v_vehicle_count
  FROM vehicles WHERE company_id = p_company_id;

  SELECT COUNT(*) INTO v_driver_with_login_count
  FROM drivers WHERE company_id = p_company_id AND user_id IS NOT NULL;

  -- Een actieve productie-credential impliceert dat de testfase voltooid is
  -- (anders had de manager-flow productie niet kunnen activeren). Voorkomt
  -- false-positive "Test-credentials ontbreken" banner nadat encrypt-credentials
  -- bij het opslaan van productie alle oudere test-rijen op is_active=false zet.
  SELECT EXISTS(
    SELECT 1 FROM company_api_credentials
    WHERE company_id = p_company_id
      AND provider = 'chiron'
      AND is_active = true
      AND environment IN ('test','production')
  ) INTO v_has_chiron_test;

  SELECT EXISTS(
    SELECT 1 FROM company_api_credentials
    WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true AND environment = 'production'
  ) INTO v_has_chiron_production;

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
    'has_chiron_production', v_has_chiron_production
  ) INTO result;

  RETURN result;
END;
$function$;