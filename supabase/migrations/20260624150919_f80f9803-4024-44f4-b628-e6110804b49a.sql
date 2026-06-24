
-- 1) company_billing_details: nieuwe Peppol velden
ALTER TABLE public.company_billing_details
  ADD COLUMN IF NOT EXISTS peppol_scheme_id text,
  ADD COLUMN IF NOT EXISTS peppol_endpoint_id text;

ALTER TABLE public.company_billing_details
  DROP CONSTRAINT IF EXISTS company_billing_details_peppol_scheme_chk;
ALTER TABLE public.company_billing_details
  ADD CONSTRAINT company_billing_details_peppol_scheme_chk
  CHECK (peppol_scheme_id IS NULL OR peppol_scheme_id IN ('0208','9925','0088','0192','GLN','VAT'));

-- Backfill vanuit bestaande peppol_id (format 'scheme:value') of vanuit companies.peppol_participant_id
UPDATE public.company_billing_details cbd
SET
  peppol_scheme_id = split_part(cbd.peppol_id, ':', 1),
  peppol_endpoint_id = split_part(cbd.peppol_id, ':', 2)
WHERE cbd.peppol_id IS NOT NULL
  AND position(':' in cbd.peppol_id) > 0
  AND cbd.peppol_scheme_id IS NULL;

-- Vul ontbrekende rijen uit companies.peppol_participant_id of KBO
INSERT INTO public.company_billing_details (
  company_id, peppol_scheme_id, peppol_endpoint_id,
  address_line1, postal_code, city, country
)
SELECT c.id,
       COALESCE(split_part(c.peppol_participant_id, ':', 1), '0208'),
       COALESCE(NULLIF(split_part(c.peppol_participant_id, ':', 2), ''),
                regexp_replace(c.kbo_number, '[^0-9]', '', 'g')),
       '-', '-', '-', 'BE'
FROM public.companies c
WHERE c.kbo_number IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.company_billing_details cbd WHERE cbd.company_id = c.id)
ON CONFLICT (company_id) DO NOTHING;

-- Updaten van bestaande rijen die nog leeg zijn voor peppol velden
UPDATE public.company_billing_details cbd
SET peppol_scheme_id = COALESCE(cbd.peppol_scheme_id, split_part(c.peppol_participant_id, ':', 1), '0208'),
    peppol_endpoint_id = COALESCE(cbd.peppol_endpoint_id,
                          NULLIF(split_part(c.peppol_participant_id, ':', 2), ''),
                          regexp_replace(c.kbo_number, '[^0-9]', '', 'g'))
FROM public.companies c
WHERE cbd.company_id = c.id
  AND (cbd.peppol_scheme_id IS NULL OR cbd.peppol_endpoint_id IS NULL)
  AND c.kbo_number IS NOT NULL;

-- 2) stripe_invoices: Billit kolommen
ALTER TABLE public.stripe_invoices
  ADD COLUMN IF NOT EXISTS billit_order_id text,
  ADD COLUMN IF NOT EXISTS billit_status text,
  ADD COLUMN IF NOT EXISTS billit_last_error text,
  ADD COLUMN IF NOT EXISTS billit_last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS billit_attempts integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_stripe_invoices_billit_status
  ON public.stripe_invoices(billit_status)
  WHERE billit_status IN ('blocked','failed','pending');

CREATE UNIQUE INDEX IF NOT EXISTS uq_stripe_invoices_billit_order
  ON public.stripe_invoices(billit_order_id) WHERE billit_order_id IS NOT NULL;

-- 3) billit_api_calls (append-only audit)
CREATE TABLE IF NOT EXISTS public.billit_api_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  stripe_invoice_id text,
  endpoint text NOT NULL,
  request_payload jsonb,
  response_status integer,
  response_body jsonb,
  success boolean NOT NULL DEFAULT false,
  error_codes text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.billit_api_calls TO authenticated;
GRANT ALL ON public.billit_api_calls TO service_role;

ALTER TABLE public.billit_api_calls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read billit_api_calls" ON public.billit_api_calls;
CREATE POLICY "Admins read billit_api_calls"
  ON public.billit_api_calls FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'platform_admin'::app_role));

-- Append-only trigger
CREATE OR REPLACE FUNCTION public.prevent_billit_api_calls_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'billit_api_calls is append-only (audit log) — % not allowed', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_billit_api_calls_no_update ON public.billit_api_calls;
CREATE TRIGGER trg_billit_api_calls_no_update
  BEFORE UPDATE OR DELETE ON public.billit_api_calls
  FOR EACH ROW EXECUTE FUNCTION public.prevent_billit_api_calls_mutation();

CREATE INDEX IF NOT EXISTS idx_billit_api_calls_invoice ON public.billit_api_calls(stripe_invoice_id);
CREATE INDEX IF NOT EXISTS idx_billit_api_calls_company ON public.billit_api_calls(company_id, created_at DESC);

-- 4) v_company_billing view uitbreiden (drop+recreate)
DROP VIEW IF EXISTS public.v_company_billing;
CREATE VIEW public.v_company_billing
WITH (security_invoker = true)
AS
SELECT
  c.id AS company_id,
  COALESCE(b.company_name, c.name) AS company_name,
  COALESCE(b.vat_number, c.btw_number) AS vat_number,
  COALESCE(b.billing_email, c.contact_email) AS billing_email,
  COALESCE(b.contact_name, c.contact_name) AS contact_name,
  b.address_line1,
  b.address_line2,
  b.postal_code,
  b.city,
  COALESCE(b.country, 'BE') AS country,
  b.peppol_id,
  b.peppol_scheme_id,
  b.peppol_endpoint_id,
  b.stripe_customer_id,
  b.synced_to_stripe_at,
  (b.company_name IS NOT NULL AND b.company_name <> '') AS has_company_override,
  (b.vat_number IS NOT NULL AND b.vat_number <> '') AS has_vat_override,
  (b.billing_email IS NOT NULL AND b.billing_email <> '') AS has_email_override,
  (b.contact_name IS NOT NULL AND b.contact_name <> '') AS has_contact_override,
  (b.address_line1 IS NOT NULL) AS has_address,
  b.created_at,
  b.updated_at
FROM public.companies c
LEFT JOIN public.company_billing_details b ON b.company_id = c.id;

GRANT SELECT ON public.v_company_billing TO authenticated, service_role;

-- 5) RPC assert_billing_complete
CREATE OR REPLACE FUNCTION public.assert_billing_complete(_company_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v RECORD;
  missing text[] := ARRAY[]::text[];
BEGIN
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
    'ok', array_length(missing,1) IS NULL,
    'missing', missing,
    'company_name', v.company_name,
    'vat_number', v.vat_number,
    'billing_email', v.billing_email,
    'address_line1', v.address_line1,
    'address_line2', v.address_line2,
    'postal_code', v.postal_code,
    'city', v.city,
    'country', v.country,
    'peppol_scheme_id', v.peppol_scheme_id,
    'peppol_endpoint_id', v.peppol_endpoint_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.assert_billing_complete(uuid) TO authenticated, service_role;
