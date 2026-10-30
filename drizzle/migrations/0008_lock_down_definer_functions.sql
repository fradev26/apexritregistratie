CREATE OR REPLACE FUNCTION public.assert_billing_complete(_company_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v RECORD;
  missing text[] := ARRAY[]::text[];
BEGIN
  IF NOT public._can_manage_company(_company_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v FROM public.v_company_billing WHERE company_id = _company_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'missing', ARRAY['company']);
  END IF;
  IF COALESCE(v.company_name,'') = '' THEN missing := missing || 'company_name'; END IF;
  IF COALESCE(v.vat_number,'') = '' THEN missing := missing || 'vat_number'; END IF;
  IF COALESCE(v.address_line1,'') IN ('','-') THEN missing := missing || 'address_line1'; END IF;
  IF COALESCE(v.postal_code,'') IN ('','-') THEN missing := missing || 'postal_code'; END IF;
  IF COALESCE(v.city,'') IN ('','-') THEN missing := missing || 'city'; END IF;
  IF COALESCE(v.country,'') = '' THEN missing := missing || 'country'; END IF;
  IF COALESCE(v.billing_email,'') = '' THEN missing := missing || 'billing_email'; END IF;
  IF COALESCE(v.peppol_scheme_id,'') = '' THEN missing := missing || 'peppol_scheme_id'; END IF;
  IF COALESCE(v.peppol_endpoint_id,'') = '' THEN missing := missing || 'peppol_endpoint_id'; END IF;
  RETURN jsonb_build_object(
    'ok', array_length(missing,1) IS NULL, 'missing', missing,
    'company_name', v.company_name, 'vat_number', v.vat_number, 'billing_email', v.billing_email,
    'address_line1', v.address_line1, 'address_line2', v.address_line2, 'postal_code', v.postal_code,
    'city', v.city, 'country', v.country,
    'peppol_scheme_id', v.peppol_scheme_id, 'peppol_endpoint_id', v.peppol_endpoint_id);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.assert_billing_complete(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.assert_billing_complete(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_booking_config(_slug text)
 RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c RECORD; pricing RECORD; br RECORD; v_preset text; v_logo text; v_custom jsonb;
BEGIN
  IF _slug IS NULL OR length(_slug) = 0 THEN RETURN NULL; END IF;
  SELECT id, name, booking_enabled, booking_brand_color, booking_logo_url INTO c
  FROM public.companies WHERE booking_slug = _slug LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT start_fee_eur, price_per_km, price_per_min, min_price_eur INTO pricing
  FROM public.company_pricing_config WHERE company_id = c.id AND is_active = true
  ORDER BY updated_at DESC LIMIT 1;
  SELECT color_preset::text, custom_colors, logo_url INTO br
  FROM public.tenant_branding WHERE company_id = c.id LIMIT 1;
  v_preset := COALESCE(br.color_preset, 'default');
  v_logo := COALESCE(br.logo_url, c.booking_logo_url);
  v_custom := br.custom_colors;
  RETURN json_build_object(
    'company_name', c.name,
    'enabled', c.booking_enabled,
    'brand_color', c.booking_brand_color,
    'logo_url', v_logo,
    'branding', json_build_object('preset', v_preset, 'custom_colors', v_custom, 'logo_url', v_logo),
    'pricing', CASE WHEN pricing IS NULL THEN NULL ELSE json_build_object(
      'start_fee_eur', pricing.start_fee_eur, 'price_per_km', pricing.price_per_km,
      'price_per_min', pricing.price_per_min, 'min_price_eur', pricing.min_price_eur) END);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.get_public_booking_config(text) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.public_booking_recent_count(text, text) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_booking_config(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.public_booking_recent_count(text, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.email_queue_dispatch() FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE VIEW public.company_api_credentials_safe WITH (security_invoker = false) AS
 SELECT id, company_id, provider, environment, display_name, is_active, test_phase_completed_at,
    webhook_url, client_id,
    CASE WHEN client_secret IS NOT NULL AND client_secret <> '' THEN '********'::text ELSE NULL::text END AS client_secret_masked,
    CASE WHEN api_key IS NOT NULL AND api_key <> '' THEN '********'::text ELSE NULL::text END AS api_key_masked,
    created_at, updated_at
   FROM public.company_api_credentials
  WHERE company_id = public.get_user_company_id(auth.uid())
     OR company_id = public.get_driver_company_id(auth.uid())
     OR public.has_role(auth.uid(), 'platform_admin')
     OR auth.role() = 'service_role';
REVOKE ALL ON public.company_api_credentials_safe FROM anon, PUBLIC;
GRANT SELECT ON public.company_api_credentials_safe TO authenticated;
GRANT ALL ON public.company_api_credentials_safe TO service_role;