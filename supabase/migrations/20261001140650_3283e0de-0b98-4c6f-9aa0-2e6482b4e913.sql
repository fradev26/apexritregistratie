CREATE OR REPLACE FUNCTION public.guard_company_protected_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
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
    'billing_activated_at','billing_blocker_reason','billing_email','billing_cycle',
    'vat_number','peppol_participant_id','vat_validated_at','vat_valid',
    'status','kbo_number','selected_plan_id','plan_selected_at',
    'sepa_mandate_ref_prefix','sepa_mandate_ref_counter',
    'api_health','activation_attempted_at',
    'last_api_alert_sent_at','last_api_alert_level',
    'onboarding_reminder_sent_at','reminder_stage','reminder_last_sent_at',
    'vehicles_setup_complete','drivers_setup_complete','assignments_setup_complete',
    'booking_slug','permit_documents_submitted_at','id','created_at'
  ];
  col text;
  n jsonb := to_jsonb(NEW);
  o jsonb := to_jsonb(OLD);
BEGIN
  -- Enkel rechtstreekse aanroepen via de API (authenticated/anon) worden gecontroleerd.
  -- SECURITY DEFINER-functies (vaste RPC's) en service role draaien als andere gebruiker.
  IF current_user NOT IN ('authenticated','anon') THEN
    RETURN NEW;
  END IF;
  FOREACH col IN ARRAY protected LOOP
    IF (n -> col) IS DISTINCT FROM (o -> col) THEN
      RAISE EXCEPTION 'apex_company_field_guard: %', col USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_company_protected_fields() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.select_plan(p_company_id uuid, p_plan_id uuid, p_vehicle_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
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
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_plan'; END IF;
  IF p_vehicle_count IS NULL OR p_vehicle_count < 1 OR p_vehicle_count > 500 THEN
    RAISE EXCEPTION 'invalid_vehicle_count';
  END IF;
  UPDATE companies
  SET selected_plan_id = p_plan_id,
      estimated_vehicles = p_vehicle_count,
      plan_selected_at = now()
  WHERE id = p_company_id;
END;
$$;
REVOKE ALL ON FUNCTION public.select_plan(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_plan(uuid, uuid, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_sepa_mandate_ref_prefix(p_company_id uuid, p_prefix text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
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