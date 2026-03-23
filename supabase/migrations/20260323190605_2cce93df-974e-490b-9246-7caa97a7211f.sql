
CREATE TABLE public.client_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  company_id uuid,
  error_message text NOT NULL,
  error_stack text,
  component_stack text,
  page_url text,
  user_agent text,
  user_role text,
  severity text NOT NULL DEFAULT 'error',
  resolved boolean NOT NULL DEFAULT false,
  resolved_by uuid,
  resolved_at timestamptz,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_client_error_logs_created_at ON public.client_error_logs(created_at DESC);
CREATE INDEX idx_client_error_logs_resolved ON public.client_error_logs(resolved, created_at DESC);
CREATE INDEX idx_client_error_logs_company ON public.client_error_logs(company_id);

ALTER TABLE public.client_error_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert error logs"
ON public.client_error_logs
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Admins can view error logs"
ON public.client_error_logs
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Admins can update error logs"
ON public.client_error_logs
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Admins can delete error logs"
ON public.client_error_logs
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'platform_admin'::app_role));
