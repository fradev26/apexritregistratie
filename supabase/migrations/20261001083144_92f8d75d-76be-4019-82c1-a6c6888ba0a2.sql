ALTER TABLE public.companies
  ADD COLUMN vat_rate_passenger numeric(5,2) NOT NULL DEFAULT 6,
  ADD COLUMN complaint_authority text,
  ADD COLUMN complaint_phone text;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_vat_rate_passenger_range
  CHECK (vat_rate_passenger >= 0 AND vat_rate_passenger <= 100);

ALTER TABLE public.vehicles
  ADD COLUMN internal_number text;

ALTER TABLE public.drivers
  ADD COLUMN first_name text,
  ADD COLUMN last_name text,
  ADD COLUMN internal_number text;

ALTER TABLE public.chiron_test_ride_archive
  ADD COLUMN pickup_address text,
  ADD COLUMN dropoff_address text;

CREATE OR REPLACE FUNCTION public.cache_chiron_test_ride_addresses(
  _archive_id uuid,
  _pickup_address text DEFAULT NULL,
  _dropoff_address text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _company_id uuid;
BEGIN
  SELECT company_id INTO _company_id
  FROM public.chiron_test_ride_archive
  WHERE id = _archive_id;

  IF _company_id IS NULL THEN
    RAISE EXCEPTION 'archive_not_found';
  END IF;

  IF NOT public.has_role(auth.uid(), 'platform_admin'::public.app_role)
     AND NOT (
       public.has_role(auth.uid(), 'company_manager'::public.app_role)
       AND _company_id = public.get_user_company_id(auth.uid())
     ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  UPDATE public.chiron_test_ride_archive
  SET pickup_address = CASE
        WHEN pickup_address IS NULL OR btrim(pickup_address) = ''
          THEN NULLIF(btrim(_pickup_address), '')
        ELSE pickup_address
      END,
      dropoff_address = CASE
        WHEN dropoff_address IS NULL OR btrim(dropoff_address) = ''
          THEN NULLIF(btrim(_dropoff_address), '')
        ELSE dropoff_address
      END
  WHERE id = _archive_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cache_chiron_test_ride_addresses(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cache_chiron_test_ride_addresses(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cache_chiron_test_ride_addresses(uuid, text, text) TO service_role;