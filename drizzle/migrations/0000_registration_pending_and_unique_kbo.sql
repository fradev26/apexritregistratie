CREATE UNIQUE INDEX IF NOT EXISTS companies_kbo_active_unique
  ON public.companies ((regexp_replace(kbo_number, '\D', '', 'g')))
  WHERE lifecycle_state IS DISTINCT FROM 'cancelled' AND kbo_number IS NOT NULL AND kbo_number <> '';

CREATE OR REPLACE FUNCTION public.create_registration_company(p_name text, p_kbo_number text, p_btw_number text, p_contact_email text, p_contact_phone text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  new_company_id UUID;
  v_kbo text := regexp_replace(coalesce(p_kbo_number, ''), '\D', '', 'g');
BEGIN
  IF p_name IS NULL OR p_name = '' THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;
  IF v_kbo = '' THEN
    RAISE EXCEPTION 'KBO number is required';
  END IF;
  IF p_contact_email IS NULL OR p_contact_email = '' THEN
    RAISE EXCEPTION 'Contact email is required';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.companies
    WHERE regexp_replace(kbo_number, '\D', '', 'g') = v_kbo
      AND lifecycle_state IS DISTINCT FROM 'cancelled'
  ) THEN
    RAISE EXCEPTION 'kbo_already_registered' USING ERRCODE = 'unique_violation';
  END IF;

  INSERT INTO public.companies (
    name, kbo_number, btw_number, contact_email, contact_phone,
    status, onboarding_step, admin_verification_status
  ) VALUES (
    p_name, p_kbo_number, NULLIF(p_btw_number, ''), p_contact_email, NULLIF(p_contact_phone, ''),
    'active', 1, 'pending'
  )
  RETURNING id INTO new_company_id;

  RETURN new_company_id;
END;
$function$;