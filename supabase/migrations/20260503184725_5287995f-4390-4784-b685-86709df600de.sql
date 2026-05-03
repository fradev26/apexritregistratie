
-- 1. Columns on companies ----------------------------------------------------
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS booking_slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS booking_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS booking_brand_color text,
  ADD COLUMN IF NOT EXISTS booking_logo_url text;

CREATE INDEX IF NOT EXISTS idx_companies_booking_slug ON public.companies (booking_slug);

-- 2. Slugify helper ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.slugify_company_name(_name text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  s text;
BEGIN
  s := lower(coalesce(_name, ''));
  s := translate(s, 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy');
  s := regexp_replace(s, '[^a-z0-9]+', '-', 'g');
  s := regexp_replace(s, '(^-+|-+$)', '', 'g');
  IF s = '' THEN s := 'company'; END IF;
  RETURN substr(s, 1, 60);
END;
$$;

-- 3. Backfill slugs for existing companies -----------------------------------
DO $$
DECLARE
  c RECORD;
  base text;
  candidate text;
  n int;
BEGIN
  FOR c IN SELECT id, name FROM public.companies WHERE booking_slug IS NULL LOOP
    base := public.slugify_company_name(c.name);
    candidate := base;
    n := 1;
    WHILE EXISTS (SELECT 1 FROM public.companies WHERE booking_slug = candidate) LOOP
      n := n + 1;
      candidate := base || '-' || n::text;
    END LOOP;
    UPDATE public.companies SET booking_slug = candidate WHERE id = c.id;
  END LOOP;
END $$;

-- 4. Auto-assign slug on insert/update --------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_company_booking_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n int := 1;
BEGIN
  IF NEW.booking_slug IS NULL OR NEW.booking_slug = '' THEN
    base := public.slugify_company_name(NEW.name);
    candidate := base;
    WHILE EXISTS (SELECT 1 FROM public.companies WHERE booking_slug = candidate AND id <> NEW.id) LOOP
      n := n + 1;
      candidate := base || '-' || n::text;
    END LOOP;
    NEW.booking_slug := candidate;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_booking_slug ON public.companies;
CREATE TRIGGER trg_companies_booking_slug
BEFORE INSERT OR UPDATE OF name, booking_slug ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.ensure_company_booking_slug();

-- 5. Public booking submissions (audit + throttling) -------------------------
CREATE TABLE IF NOT EXISTS public.public_booking_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  ride_id uuid,
  ip_hash text,
  user_agent text,
  status text NOT NULL DEFAULT 'created',
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pbs_company ON public.public_booking_submissions (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pbs_ip ON public.public_booking_submissions (ip_hash, created_at DESC);

ALTER TABLE public.public_booking_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read submissions" ON public.public_booking_submissions
  FOR SELECT USING (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Managers read own company submissions" ON public.public_booking_submissions
  FOR SELECT USING (company_id = get_user_company_id(auth.uid()));

-- No public insert/update/delete policy: edge function uses service role.

-- 6. Public RPC: get config by slug -----------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_booking_config(_slug text)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
  pricing RECORD;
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

  RETURN json_build_object(
    'company_id', c.id,
    'company_name', c.name,
    'enabled', c.booking_enabled,
    'brand_color', c.booking_brand_color,
    'logo_url', c.booking_logo_url,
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
$$;

GRANT EXECUTE ON FUNCTION public.get_public_booking_config(text) TO anon, authenticated;

-- 7. Server-side insert RPC (used by edge function w/ service role) ---------
CREATE OR REPLACE FUNCTION public.create_public_booking(
  _slug text,
  _pickup_address text,
  _pickup_lat double precision,
  _pickup_lng double precision,
  _dropoff_address text,
  _dropoff_lat double precision,
  _dropoff_lng double precision,
  _pickup_time timestamptz,
  _price_eur numeric,
  _customer_name text,
  _customer_phone text,
  _customer_email text,
  _ip_hash text,
  _user_agent text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
  v_customer_id uuid;
  v_ride_id uuid;
  v_ritnummer text;
  v_phone_tail text;
  v_existing_customer uuid;
BEGIN
  SELECT id, booking_enabled INTO c FROM public.companies WHERE booking_slug = _slug LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  IF NOT c.booking_enabled THEN
    RAISE EXCEPTION 'BOOKING_DISABLED' USING ERRCODE = 'P0001';
  END IF;

  -- Optional customer (duplicate detection: same name + last 6 phone digits)
  IF _customer_name IS NOT NULL AND length(trim(_customer_name)) > 0 THEN
    v_phone_tail := right(regexp_replace(coalesce(_customer_phone, ''), '\D', '', 'g'), 6);

    IF v_phone_tail <> '' THEN
      SELECT id INTO v_existing_customer
      FROM public.customers
      WHERE company_id = c.id
        AND lower(trim(name)) = lower(trim(_customer_name))
        AND right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 6) = v_phone_tail
      LIMIT 1;
    END IF;

    IF v_existing_customer IS NOT NULL THEN
      v_customer_id := v_existing_customer;
    ELSE
      INSERT INTO public.customers (company_id, name, phone, email, customer_type, notes)
      VALUES (
        c.id,
        trim(_customer_name),
        NULLIF(trim(coalesce(_customer_phone, '')), ''),
        NULLIF(trim(coalesce(_customer_email, '')), ''),
        'particulier',
        'Aangemaakt via online boeking'
      )
      RETURNING id INTO v_customer_id;
    END IF;
  END IF;

  v_ritnummer := 'BK' || to_char(now() AT TIME ZONE 'utc', 'YYMMDDHH24MISS') ||
                 lpad((floor(random() * 1000))::text, 3, '0');

  INSERT INTO public.rides (
    ritnummer, company_id, customer_id,
    pickup_address, dropoff_address,
    start_lat, start_lng, end_lat, end_lng,
    pickup_time, price_eur,
    ride_status, created_by_role,
    manager_note
  ) VALUES (
    v_ritnummer, c.id, v_customer_id,
    _pickup_address, _dropoff_address,
    _pickup_lat, _pickup_lng, _dropoff_lat, _dropoff_lng,
    _pickup_time, _price_eur,
    'draft', 'public_booking',
    'Online boeking'
  )
  RETURNING id INTO v_ride_id;

  INSERT INTO public.public_booking_submissions (company_id, ride_id, ip_hash, user_agent, status)
  VALUES (c.id, v_ride_id, _ip_hash, _user_agent, 'created');

  RETURN json_build_object(
    'ritnummer', v_ritnummer,
    'ride_id', v_ride_id,
    'company_id', c.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_public_booking(text, text, double precision, double precision, text, double precision, double precision, timestamptz, numeric, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_booking(text, text, double precision, double precision, text, double precision, double precision, timestamptz, numeric, text, text, text, text, text) TO service_role;

-- 8. Throttle helper --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.public_booking_recent_count(_ip_hash text, _slug text)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid;
  v_ip_count int;
  v_slug_count int;
BEGIN
  SELECT id INTO v_company_id FROM public.companies WHERE booking_slug = _slug LIMIT 1;
  IF v_company_id IS NULL THEN
    RETURN json_build_object('ip_recent', 0, 'slug_recent', 0);
  END IF;

  SELECT COUNT(*) INTO v_ip_count FROM public.public_booking_submissions
  WHERE ip_hash = _ip_hash AND created_at > now() - interval '10 minutes';

  SELECT COUNT(*) INTO v_slug_count FROM public.public_booking_submissions
  WHERE company_id = v_company_id AND created_at > now() - interval '1 hour';

  RETURN json_build_object('ip_recent', v_ip_count, 'slug_recent', v_slug_count);
END;
$$;

GRANT EXECUTE ON FUNCTION public.public_booking_recent_count(text, text) TO service_role;
