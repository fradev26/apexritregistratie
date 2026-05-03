
-- 1. Enum
DO $$ BEGIN
  CREATE TYPE public.branding_preset AS ENUM ('default','blue','mono','dark','custom');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tenant branding table
CREATE TABLE IF NOT EXISTS public.tenant_branding (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  color_preset public.branding_preset NOT NULL DEFAULT 'default',
  custom_colors jsonb,
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_branding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers view own branding"
  ON public.tenant_branding FOR SELECT
  USING (company_id = public.get_user_company_id(auth.uid())
         OR public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Managers insert own branding"
  ON public.tenant_branding FOR INSERT
  WITH CHECK ((public.has_role(auth.uid(), 'company_manager'::app_role) AND company_id = public.get_user_company_id(auth.uid()))
              OR public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Managers update own branding"
  ON public.tenant_branding FOR UPDATE
  USING ((public.has_role(auth.uid(), 'company_manager'::app_role) AND company_id = public.get_user_company_id(auth.uid()))
         OR public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Managers delete own branding"
  ON public.tenant_branding FOR DELETE
  USING ((public.has_role(auth.uid(), 'company_manager'::app_role) AND company_id = public.get_user_company_id(auth.uid()))
         OR public.has_role(auth.uid(), 'platform_admin'::app_role));

CREATE TRIGGER trg_tenant_branding_updated_at
  BEFORE UPDATE ON public.tenant_branding
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Seed van bestaande branding (booking_logo_url + booking_brand_color)
INSERT INTO public.tenant_branding (company_id, color_preset, custom_colors, logo_url)
SELECT c.id, 'default'::public.branding_preset, NULL, c.booking_logo_url
FROM public.companies c
WHERE c.booking_logo_url IS NOT NULL OR c.booking_brand_color IS NOT NULL
ON CONFLICT (company_id) DO NOTHING;

-- 4. Update RPC get_public_booking_config: voeg branding-blok toe
CREATE OR REPLACE FUNCTION public.get_public_booking_config(_slug text)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c RECORD;
  pricing RECORD;
  br RECORD;
  v_preset text;
  v_logo text;
  v_custom jsonb;
BEGIN
  IF _slug IS NULL OR length(_slug) = 0 THEN
    RETURN NULL;
  END IF;

  SELECT id, name, booking_enabled, booking_brand_color, booking_logo_url
    INTO c
  FROM public.companies
  WHERE booking_slug = _slug
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT start_fee_eur, price_per_km, price_per_min, min_price_eur
    INTO pricing
  FROM public.company_pricing_config
  WHERE company_id = c.id AND is_active = true
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT color_preset::text, custom_colors, logo_url
    INTO br
  FROM public.tenant_branding
  WHERE company_id = c.id
  LIMIT 1;

  v_preset := COALESCE(br.color_preset, 'default');
  v_logo := COALESCE(br.logo_url, c.booking_logo_url);
  v_custom := br.custom_colors;

  RETURN json_build_object(
    'company_id', c.id,
    'company_name', c.name,
    'enabled', c.booking_enabled,
    'brand_color', c.booking_brand_color, -- backward-compat
    'logo_url', v_logo,                   -- backward-compat
    'branding', json_build_object(
      'preset', v_preset,
      'custom_colors', v_custom,
      'logo_url', v_logo
    ),
    'pricing', CASE
      WHEN pricing IS NULL THEN NULL
      ELSE json_build_object(
        'start_fee_eur', pricing.start_fee_eur,
        'price_per_km', pricing.price_per_km,
        'price_per_min', pricing.price_per_min,
        'min_price_eur', pricing.min_price_eur
      )
    END
  );
END;
$function$;

-- 5. Storage bucket tenant-branding (public read)
INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-branding', 'tenant-branding', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Public read
CREATE POLICY "Tenant branding public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'tenant-branding');

-- Managers upload to own company prefix
CREATE POLICY "Managers upload own branding asset"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'tenant-branding'
    AND (
      public.has_role(auth.uid(), 'platform_admin'::app_role)
      OR (
        public.has_role(auth.uid(), 'company_manager'::app_role)
        AND (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text
      )
    )
  );

CREATE POLICY "Managers update own branding asset"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'tenant-branding'
    AND (
      public.has_role(auth.uid(), 'platform_admin'::app_role)
      OR (
        public.has_role(auth.uid(), 'company_manager'::app_role)
        AND (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text
      )
    )
  );

CREATE POLICY "Managers delete own branding asset"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'tenant-branding'
    AND (
      public.has_role(auth.uid(), 'platform_admin'::app_role)
      OR (
        public.has_role(auth.uid(), 'company_manager'::app_role)
        AND (storage.foldername(name))[1] = public.get_user_company_id(auth.uid())::text
      )
    )
  );
