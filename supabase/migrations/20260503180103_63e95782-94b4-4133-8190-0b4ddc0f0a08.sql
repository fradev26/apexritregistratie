-- 1. Immutability: block UPDATE and DELETE on chiron_api_calls (audit log)
CREATE OR REPLACE FUNCTION public.prevent_chiron_api_calls_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'chiron_api_calls is append-only (audit log) — % not allowed', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS chiron_api_calls_no_update ON public.chiron_api_calls;
CREATE TRIGGER chiron_api_calls_no_update
  BEFORE UPDATE ON public.chiron_api_calls
  FOR EACH ROW EXECUTE FUNCTION public.prevent_chiron_api_calls_mutation();

DROP TRIGGER IF EXISTS chiron_api_calls_no_delete ON public.chiron_api_calls;
CREATE TRIGGER chiron_api_calls_no_delete
  BEFORE DELETE ON public.chiron_api_calls
  FOR EACH ROW EXECUTE FUNCTION public.prevent_chiron_api_calls_mutation();

-- 2. Drivers can SELECT chiron_api_calls for their own company
DROP POLICY IF EXISTS "Drivers view own company chiron api calls" ON public.chiron_api_calls;
CREATE POLICY "Drivers view own company chiron api calls"
ON public.chiron_api_calls
FOR SELECT
TO authenticated
USING (
  company_id IS NOT NULL
  AND company_id = public.get_driver_company_id(auth.uid())
);

-- 3. Index for efficient lookup by ritnummer + company
CREATE INDEX IF NOT EXISTS idx_chiron_api_calls_company_ritnummer
  ON public.chiron_api_calls (company_id, ritnummer, created_at DESC);
