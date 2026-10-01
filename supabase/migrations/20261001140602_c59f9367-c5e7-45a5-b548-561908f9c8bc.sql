-- K1/K2: e-mail-gebaseerde opzoekfunctie (alleen interne processen)
CREATE OR REPLACE FUNCTION public.admin_find_user_by_email(_email text)
RETURNS TABLE (id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id, (u.email)::text
  FROM auth.users u
  WHERE lower(u.email) = lower(_email)
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO service_role;

-- K3: tabel-INSERT en tabel-UPDATE intrekken; kolom-GRANT UPDATE op de witte lijst
REVOKE INSERT, UPDATE ON public.companies FROM authenticated;
REVOKE INSERT, UPDATE ON public.companies FROM anon;

GRANT UPDATE (
  name, btw_number, contact_email, contact_phone, contact_name,
  exploitatievergunning_nummer, vat_rate_passenger,
  complaint_authority, complaint_phone,
  onboarding_step, onboarding_completed_at, tour_dismissed,
  default_payment_method,
  booking_enabled, booking_brand_color, booking_logo_url,
  estimated_vehicles,
  billing_address_line1, billing_address_line2, billing_postal_code, billing_city, billing_country
) ON public.companies TO authenticated;

-- Anonieme invoeging van bedrijven vervalt (registratie loopt via create_registration_company)
DROP POLICY IF EXISTS "Rate limited anonymous company creation" ON public.companies;

-- Bedrijfs-id vastzetten op de eigen rij
DROP POLICY IF EXISTS "Company managers can update their own company" ON public.companies;
CREATE POLICY "Company managers can update their own company"
ON public.companies
FOR UPDATE TO authenticated
USING (id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'))
WITH CHECK (id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'));

-- K3: guard-trigger — beschermde velden nooit wijzigbaar voor authenticated zonder adminrol
CREATE OR REPLACE FUNCTION public.guard_company_protected_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  protected text[] := ARRAY[
    'payment_status','requires_payment_method','subscription_status','subscription_source',
    'trial_ends_at','current_period_end','cancel_at_period_end','last_stripe_sync_at',
    'lifecycle_state','manual_plan_id','manual_vehicle_count','manual_starts_at','manual_ends_at',
    'manual_status','manual_granted_by','manual_reason','is_internal',
    'admin_verification_status','admin_notes',
    'stripe_customer_id','stripe_subscription_id',
    'billing_plan_name','billing_vehicle_count','billing_price_per_unit','billing_mrr',
    'billing_activated_at','billing_blocker_reason','billing_email',
    'vat_number','peppol_participant_id','vat_validated_at','vat_valid',
    'status','kbo_number','selected_plan_id','plan_selected_at',
    'sepa_mandate_ref_prefix','sepa_mandate_ref_counter',
    'api_health','activation_attempted_at',
    'last_api_alert_sent_at','last_api_alert_level',
    'onboarding_reminder_sent_at','reminder_stage','reminder_last_sent_at',
    'vehicles_setup_complete','drivers_setup_complete','assignments_setup_complete',
    'booking_slug','id','created_at'
  ];
  col text;
BEGIN
  -- Interne processen (service role / owner) passeren
  IF current_setting('role') IN ('service_role','postgres') THEN
    RETURN NEW;
  END IF;
  -- Platform admins passeren
  IF has_role(auth.uid(), 'platform_admin') THEN
    RETURN NEW;
  END IF;
  FOREACH col IN ARRAY protected LOOP
    IF TG_NARGS = 0 AND NOT NEW::text IS NOT DISTINCT FROM OLD::text THEN
      NULL; -- volledig gelijk: niets te weigeren
    END IF;
    IF (to_jsonb(NEW) ->> col) IS DISTINCT FROM (to_jsonb(OLD) ->> col) THEN
      RAISE EXCEPTION 'apex_company_field_guard: %', col
        USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_protected_fields ON public.companies;
CREATE TRIGGER trg_guard_company_protected_fields
BEFORE UPDATE ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.guard_company_protected_fields();

-- Plankeuze door manager (vervangt directe update van selected_plan_id)
CREATE OR REPLACE FUNCTION public.select_plan(p_company_id uuid, p_plan_id uuid, p_vehicle_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  plan record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid() AND role = 'company_manager' AND company_id = p_company_id
  ) AND NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO plan FROM pricing_plans WHERE id = p_plan_id AND coalesce(is_active, true);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_plan';
  END IF;
  IF p_vehicle_count IS NULL OR p_vehicle_count < 1 OR p_vehicle_count > 200 THEN
    RAISE EXCEPTION 'invalid_vehicle_count';
  END IF;
  IF plan.max_vehicles IS NOT NULL AND p_vehicle_count > plan.max_vehicles THEN
    RAISE EXCEPTION 'vehicle_count_above_plan';
  END IF;
  IF p_vehicle_count < plan.min_vehicles THEN
    RAISE EXCEPTION 'vehicle_count_below_plan';
  END IF;
  UPDATE companies
  SET selected_plan_id = p_plan_id::text,
      estimated_vehicles = p_vehicle_count,
      plan_selected_at = now()
  WHERE id = p_company_id;
END;
$$;
REVOKE ALL ON FUNCTION public.select_plan(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_plan(uuid, uuid, integer) TO authenticated;

-- SEPA-prefix door manager
CREATE OR REPLACE FUNCTION public.set_sepa_mandate_ref_prefix(p_company_id uuid, p_prefix text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid() AND role = 'company_manager' AND company_id = p_company_id
  ) AND NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_prefix IS NULL OR p_prefix !~ '^[A-Z0-9]([A-Z0-9-]{0,26})$' THEN
    RAISE EXCEPTION 'invalid_prefix';
  END IF;
  UPDATE companies SET sepa_mandate_ref_prefix = p_prefix WHERE id = p_company_id;
END;
$$;
REVOKE ALL ON FUNCTION public.set_sepa_mandate_ref_prefix(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_sepa_mandate_ref_prefix(uuid, text) TO authenticated;

-- Verificatiestatus door admin (vervangt directe update van admin_verification_status/admin_notes)
CREATE OR REPLACE FUNCTION public.admin_update_company_verification(p_company_id uuid, p_status text, p_notes text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'platform_admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('verified','flagged','pending') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;
  UPDATE companies
  SET admin_verification_status = coalesce(p_status, admin_verification_status),
      admin_notes = coalesce(p_notes, admin_notes)
  WHERE id = p_company_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_update_company_verification(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_company_verification(uuid, text, text) TO authenticated;
GRANT ALL ON public.companies TO service_role;