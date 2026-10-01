REVOKE EXECUTE ON FUNCTION public._chiron_ride_gate(rides, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.start_ride(uuid, timestamptz, double precision, double precision, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.complete_ride(uuid, timestamptz, double precision, double precision, numeric, numeric, text, text, text, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public._can_manage_company(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public._can_manage_company(uuid) TO service_role;