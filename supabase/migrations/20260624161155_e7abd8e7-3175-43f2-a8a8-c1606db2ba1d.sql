
-- SEPA mandate reference as single source of truth

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS sepa_mandate_ref_prefix TEXT,
  ADD COLUMN IF NOT EXISTS sepa_mandate_ref_counter INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.companies
  DROP CONSTRAINT IF EXISTS companies_sepa_mandate_ref_prefix_check;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_sepa_mandate_ref_prefix_check
  CHECK (sepa_mandate_ref_prefix IS NULL OR sepa_mandate_ref_prefix ~ '^[A-Z0-9]([A-Z0-9-]{0,26})$');

-- Generator: monotone, formatted, validated. Service-role caller (edge fn).
CREATE OR REPLACE FUNCTION public.generate_sepa_mandate_reference(p_company_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix  text;
  v_counter integer;
  v_ref     text;
BEGIN
  SELECT sepa_mandate_ref_prefix, sepa_mandate_ref_counter
    INTO v_prefix, v_counter
  FROM public.companies
  WHERE id = p_company_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'company_not_found';
  END IF;

  IF v_prefix IS NULL OR length(v_prefix) = 0 THEN
    RAISE EXCEPTION 'prefix_not_configured';
  END IF;

  v_counter := COALESCE(v_counter, 0) + 1;

  UPDATE public.companies
     SET sepa_mandate_ref_counter = v_counter,
         updated_at = now()
   WHERE id = p_company_id;

  v_ref := v_prefix || '-' || lpad(v_counter::text, 6, '0');

  IF length(v_ref) > 35 OR v_ref !~ '^[A-Z0-9-]+$' THEN
    RAISE EXCEPTION 'generated_reference_invalid: %', v_ref;
  END IF;

  RETURN v_ref;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_sepa_mandate_reference(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_sepa_mandate_reference(uuid) TO service_role;

-- Immutability trigger: mandate_reference can never be changed once set
CREATE OR REPLACE FUNCTION public.enforce_sepa_mandate_reference_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.mandate_reference IS NOT NULL
     AND NEW.mandate_reference IS DISTINCT FROM OLD.mandate_reference THEN
    RAISE EXCEPTION 'mandate_reference is immutable (was %, attempted %)',
      OLD.mandate_reference, NEW.mandate_reference;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sepa_mandate_reference_immutable ON public.sepa_mandates;
CREATE TRIGGER trg_sepa_mandate_reference_immutable
  BEFORE UPDATE ON public.sepa_mandates
  FOR EACH ROW EXECUTE FUNCTION public.enforce_sepa_mandate_reference_immutable();

-- Allow managers to update prefix only (column-level). Counter blijft service-role.
GRANT UPDATE (sepa_mandate_ref_prefix) ON public.companies TO authenticated;
