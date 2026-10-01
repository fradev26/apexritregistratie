ALTER TABLE public.rides ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

REVOKE ALL ON public.rides FROM anon;
REVOKE UPDATE ON public.rides FROM authenticated;
DO $$
DECLARE cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ',') INTO cols
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='rides'
    AND column_name NOT IN ('id','company_id','ritnummer','created_at','created_by','created_by_role','is_demo');
  EXECUTE format('GRANT UPDATE (%s) ON public.rides TO authenticated', cols);
END $$;

DROP POLICY IF EXISTS "Insert rides" ON public.rides;
CREATE POLICY "Insert rides" ON public.rides FOR INSERT TO authenticated
WITH CHECK ((company_id = get_driver_company_id(auth.uid())) OR (company_id = get_user_company_id(auth.uid())) OR has_role(auth.uid(), 'platform_admin'::app_role));

DROP POLICY IF EXISTS "Update rides" ON public.rides;
CREATE POLICY "Update rides" ON public.rides FOR UPDATE TO authenticated
USING ((driver_id IN (SELECT drivers.id FROM drivers WHERE drivers.user_id = auth.uid())) OR ((driver_id IS NULL) AND (company_id = get_driver_company_id(auth.uid()))) OR (company_id = get_user_company_id(auth.uid())) OR has_role(auth.uid(), 'platform_admin'::app_role))
WITH CHECK ((company_id = get_driver_company_id(auth.uid())) OR (company_id = get_user_company_id(auth.uid())) OR has_role(auth.uid(), 'platform_admin'::app_role));

DROP POLICY IF EXISTS "Platform admins can delete rides" ON public.rides;
CREATE POLICY "Platform admins can delete rides" ON public.rides FOR DELETE TO authenticated USING (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE OR REPLACE FUNCTION public.guard_ride_protected_fields()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF coalesce(current_setting('apex.ride_rpc', true), '') = 'on' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.ride_status NOT IN ('draft','assigned') THEN
      RAISE EXCEPTION 'PROTECTED_FIELD: een nieuwe rit kan enkel als concept of toegewezen aangemaakt worden' USING ERRCODE='42501';
    END IF;
    IF NEW.chiron_status IS NOT NULL OR NEW.start_time IS NOT NULL OR NEW.start_lat IS NOT NULL OR NEW.start_lng IS NOT NULL
       OR NEW.end_time IS NOT NULL OR NEW.end_lat IS NOT NULL OR NEW.end_lng IS NOT NULL OR NEW.afstand_km IS NOT NULL
       OR NEW.kostprijs_eur IS NOT NULL OR coalesce(NEW.is_error,false) OR NEW.completed_at IS NOT NULL OR NEW.is_demo THEN
      RAISE EXCEPTION 'PROTECTED_FIELD: registratievelden kunnen niet bij het aanmaken ingevuld worden' USING ERRCODE='42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.ritnummer IS DISTINCT FROM OLD.ritnummer OR NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: ritnummer en bedrijf zijn niet wijzigbaar' USING ERRCODE='42501';
  END IF;
  IF NEW.ride_status IS DISTINCT FROM OLD.ride_status AND NEW.ride_status IN ('started','completed') THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: ritstatus % kan enkel via starten/afronden in de app gezet worden', NEW.ride_status USING ERRCODE = '42501';
  END IF;
  IF ROW(NEW.chiron_status, NEW.is_error, NEW.start_time, NEW.start_lat, NEW.start_lng, NEW.end_time, NEW.end_lat, NEW.end_lng,
         NEW.completed_at, NEW.afstand_km, NEW.kostprijs_eur, NEW.auto_close_reason, NEW.auto_closed_at, NEW.chiron_retry_until,
         NEW.chiron_open_issue, NEW.chiron_issue_deadline, NEW.chiron_issue_detail)
     IS DISTINCT FROM
     ROW(OLD.chiron_status, OLD.is_error, OLD.start_time, OLD.start_lat, OLD.start_lng, OLD.end_time, OLD.end_lat, OLD.end_lng,
         OLD.completed_at, OLD.afstand_km, OLD.kostprijs_eur, OLD.auto_close_reason, OLD.auto_closed_at, OLD.chiron_retry_until,
         OLD.chiron_open_issue, OLD.chiron_issue_deadline, OLD.chiron_issue_detail) THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: Chiron- en ritregistratievelden kunnen niet rechtstreeks gewijzigd worden' USING ERRCODE = '42501';
  END IF;
  IF OLD.ride_status IN ('started','arrived','completed') OR OLD.start_time IS NOT NULL THEN
    IF ROW(NEW.price_eur, NEW.payment_method, NEW.contractnummer, NEW.contractant, NEW.subregistratie, NEW.vehicle_id, NEW.driver_id, NEW.customer_id)
       IS DISTINCT FROM
       ROW(OLD.price_eur, OLD.payment_method, OLD.contractnummer, OLD.contractant, OLD.subregistratie, OLD.vehicle_id, OLD.driver_id, OLD.customer_id) THEN
      RAISE EXCEPTION 'PROTECTED_FIELD: prijs, betaalwijze, contract, voertuig en chauffeur zijn vergrendeld na vertrek' USING ERRCODE='42501';
    END IF;
  END IF;
  IF NEW.manager_note IS DISTINCT FROM OLD.manager_note
     AND NOT (public.has_role(_uid,'platform_admin') OR public.has_role(_uid,'company_manager')) THEN
    RAISE EXCEPTION 'PROTECTED_FIELD: enkel managers kunnen de notitie wijzigen' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_ride_protected_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS a_guard_ride_protected_fields ON public.rides;
CREATE TRIGGER a_guard_ride_protected_fields BEFORE INSERT OR UPDATE ON public.rides
FOR EACH ROW EXECUTE FUNCTION public.guard_ride_protected_fields();

CREATE OR REPLACE FUNCTION public.get_rides_stats(p_company_id uuid)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE result JSON; today_start timestamptz := date_trunc('day', now()); week_start timestamptz := now() - interval '7 days'; month_start timestamptz := date_trunc('month', now());
BEGIN
  IF auth.role() <> 'service_role' AND NOT (p_company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(),'platform_admin')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
  END IF;
  SELECT json_build_object(
    'total_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo),
    'completed_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo AND chiron_status = 'aankomst' AND coalesce(is_error,false) = false),
    'in_progress_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo AND chiron_status = 'vertrek' AND coalesce(is_error,false) = false),
    'today_count', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo AND chiron_status = 'aankomst' AND coalesce(is_error,false) = false AND end_time >= today_start),
    'week_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo AND chiron_status = 'aankomst' AND coalesce(is_error,false) = false AND end_time >= week_start),
    'month_completed', (SELECT COUNT(*) FROM rides WHERE company_id = p_company_id AND NOT is_demo AND chiron_status = 'aankomst' AND coalesce(is_error,false) = false AND end_time >= month_start)
  ) INTO result;
  RETURN result;
END $function$;
REVOKE EXECUTE ON FUNCTION public.get_rides_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_rides_stats(uuid) TO authenticated, service_role;