-- Create SECURITY DEFINER function to handle company creation atomically
-- This bypasses RLS and returns the new company ID safely

CREATE OR REPLACE FUNCTION public.create_registration_company(
  p_name TEXT,
  p_kbo_number TEXT,
  p_btw_number TEXT,
  p_contact_email TEXT,
  p_contact_phone TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_company_id UUID;
BEGIN
  -- Validate required fields
  IF p_name IS NULL OR p_name = '' THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;
  
  IF p_kbo_number IS NULL OR p_kbo_number = '' THEN
    RAISE EXCEPTION 'KBO number is required';
  END IF;
  
  IF p_contact_email IS NULL OR p_contact_email = '' THEN
    RAISE EXCEPTION 'Contact email is required';
  END IF;

  -- Insert company and return ID
  INSERT INTO public.companies (
    name,
    kbo_number,
    btw_number,
    contact_email,
    contact_phone,
    status,
    onboarding_step,
    admin_verification_status
  )
  VALUES (
    p_name,
    p_kbo_number,
    NULLIF(p_btw_number, ''),
    p_contact_email,
    NULLIF(p_contact_phone, ''),
    'active',
    1,
    'verified'
  )
  RETURNING id INTO new_company_id;
  
  RETURN new_company_id;
END;
$$;

-- Grant execute permission to authenticated and anon (Edge Function uses service role)
GRANT EXECUTE ON FUNCTION public.create_registration_company TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_registration_company TO anon;