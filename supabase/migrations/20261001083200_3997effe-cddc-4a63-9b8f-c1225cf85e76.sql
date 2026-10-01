CREATE OR REPLACE FUNCTION public.cache_chiron_test_ride_addresses(
  _archive_id uuid,
  _pickup_address text DEFAULT NULL,
  _dropoff_address text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'archive_not_found_or_forbidden';
  END IF;
END;
$$;

GRANT UPDATE (pickup_address, dropoff_address) ON public.chiron_test_ride_archive TO authenticated;

CREATE POLICY "Managers cache own company archive addresses"
ON public.chiron_test_ride_archive
FOR UPDATE
TO authenticated
USING (
  (public.has_role(auth.uid(), 'company_manager'::public.app_role)
   AND company_id = public.get_user_company_id(auth.uid()))
  OR public.has_role(auth.uid(), 'platform_admin'::public.app_role)
)
WITH CHECK (
  (public.has_role(auth.uid(), 'company_manager'::public.app_role)
   AND company_id = public.get_user_company_id(auth.uid()))
  OR public.has_role(auth.uid(), 'platform_admin'::public.app_role)
);