-- Read-only revenue feed for admin.frades.be (TAXI FRADES project). The caller proves itself with a
-- random key; only its SHA-256 hash is stored here, so this database never holds the key itself.
CREATE TABLE public.integration_key_hashes (
  name text PRIMARY KEY,
  key_sha256 text NOT NULL CHECK (key_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.integration_key_hashes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.integration_key_hashes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.integration_key_hashes TO service_role;

-- One line per paid invoice, excl. BTW, in the (Brussels) month the invoice was made.
-- Trials (EUR 0), drafts, open, void and internal/demo companies are left out.
CREATE FUNCTION public.export_revenue_lines(p_key text, p_from date)
RETURNS TABLE (external_id text, month date, description text, amount numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_key IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.integration_key_hashes k
    WHERE k.name = 'frades_revenue' AND k.key_sha256 = encode(extensions.digest(p_key, 'sha256'), 'hex')
  ) THEN
    RAISE EXCEPTION 'invalid key' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT l.external_id, l.month, l.description, l.amount FROM (
    SELECT 'stripe:' || i.stripe_invoice_id AS external_id,
      date_trunc('month', coalesce(to_timestamp((i.raw_payload->>'created')::double precision), i.created_at) AT TIME ZONE 'Europe/Brussels')::date AS month,
      concat_ws(' · ', trim(c.name), i.invoice_number) AS description,
      round(coalesce((i.raw_payload->>'total_excluding_tax')::numeric / 100, i.amount_total - i.amount_tax), 2) AS amount
    FROM public.stripe_invoices i LEFT JOIN public.companies c ON c.id = i.company_id
    WHERE i.status = 'paid' AND i.currency = 'EUR' AND coalesce((i.raw_payload->>'livemode')::boolean, true)
      AND NOT coalesce(c.is_internal, false) AND NOT coalesce(c.is_demo, false)
    UNION ALL
    SELECT 'manual:' || m.id::text,
      date_trunc('month', m.created_at AT TIME ZONE 'Europe/Brussels')::date,
      concat_ws(' · ', trim(c.name), m.invoice_number),
      round(m.amount_excl_vat, 2)
    FROM public.manual_invoices m LEFT JOIN public.companies c ON c.id = m.company_id
    WHERE m.status = 'paid'
      AND NOT coalesce(c.is_internal, false) AND NOT coalesce(c.is_demo, false)
  ) l
  WHERE l.amount > 0 AND l.month >= p_from
  ORDER BY l.month, l.external_id;
END $$;
REVOKE ALL ON FUNCTION public.export_revenue_lines(text, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.export_revenue_lines(text, date) TO anon, authenticated, service_role;
