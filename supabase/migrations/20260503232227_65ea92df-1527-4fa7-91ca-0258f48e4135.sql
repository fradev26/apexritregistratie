CREATE TABLE public.website_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  contact_name text NOT NULL,
  email text NOT NULL,
  phone text,
  message text,
  tenant_id uuid,
  status text NOT NULL DEFAULT 'new',
  user_agent text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.website_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit website lead (rate limited)"
  ON public.website_leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'new' AND public.check_registration_rate_limit());

CREATE POLICY "Platform admins manage website leads"
  ON public.website_leads FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE INDEX idx_website_leads_created_at ON public.website_leads (created_at DESC);
CREATE INDEX idx_website_leads_status ON public.website_leads (status);