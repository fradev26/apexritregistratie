CREATE TABLE public.chiron_test_ride_archive (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  ritnummer text NOT NULL,
  vertrek_payload jsonb,
  aankomst_payload jsonb,
  vertrek_sent_at timestamptz,
  aankomst_sent_at timestamptz,
  archived_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, ritnummer)
);

CREATE INDEX idx_chiron_test_ride_archive_company ON public.chiron_test_ride_archive(company_id);

ALTER TABLE public.chiron_test_ride_archive ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers view own company archive"
ON public.chiron_test_ride_archive
FOR SELECT
USING (
  (company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

CREATE POLICY "Admins manage all archive"
ON public.chiron_test_ride_archive
FOR ALL
USING (has_role(auth.uid(), 'platform_admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Service role manages archive"
ON public.chiron_test_ride_archive
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');