CREATE OR REPLACE FUNCTION public.resolve_open_departure(_ride_id uuid, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r rides; _uid uuid := auth.uid();
BEGIN
  PERFORM set_config('apex.ride_rpc', 'on', true);
  SELECT * INTO r FROM rides WHERE id = _ride_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RIDE_NOT_FOUND'; END IF;
  IF NOT (public.has_role(_uid, 'platform_admin')
       OR (public.has_role(_uid, 'company_manager') AND public.get_user_company_id(_uid) = r.company_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF r.chiron_open_issue IS NULL OR r.chiron_open_issue NOT IN ('open_departure_cancelled','offline_action_rejected') THEN
    RAISE EXCEPTION 'INVALID_STATE';
  END IF;
  UPDATE rides SET chiron_open_issue = NULL, chiron_issue_deadline = NULL,
    chiron_issue_detail = NULL, is_error = false,
    manager_note = CASE r.chiron_open_issue WHEN 'offline_action_rejected' THEN 'Geweigerde offline actie afgehandeld: '
                   ELSE 'Open vertrek afgehandeld: ' END || coalesce(nullif(btrim(_note),''), '-')
  WHERE id = r.id;
  RETURN jsonb_build_object('ok', true);
END $$;