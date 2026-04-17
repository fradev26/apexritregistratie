-- Status enum
CREATE TYPE public.api_help_status AS ENUM ('pending', 'in_progress', 'completed', 'cancelled');
CREATE TYPE public.contact_method AS ENUM ('email', 'phone');

-- Table
CREATE TABLE public.api_setup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  status public.api_help_status NOT NULL DEFAULT 'pending',
  reason text,
  contact_phone text,
  preferred_contact_method public.contact_method NOT NULL DEFAULT 'email',
  admin_notes text,
  assigned_admin_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

-- Only one active request per company
CREATE UNIQUE INDEX api_setup_requests_one_active_per_company
  ON public.api_setup_requests (company_id)
  WHERE status IN ('pending', 'in_progress');

CREATE INDEX api_setup_requests_status_idx ON public.api_setup_requests(status);
CREATE INDEX api_setup_requests_company_idx ON public.api_setup_requests(company_id);

-- updated_at trigger
CREATE TRIGGER set_api_setup_requests_updated_at
BEFORE UPDATE ON public.api_setup_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.api_setup_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers view their company requests"
ON public.api_setup_requests FOR SELECT
USING (
  (company_id = public.get_user_company_id(auth.uid()))
  OR public.has_role(auth.uid(), 'platform_admin'::app_role)
);

CREATE POLICY "Managers create requests for their company"
ON public.api_setup_requests FOR INSERT
WITH CHECK (
  requested_by = auth.uid()
  AND (
    company_id = public.get_user_company_id(auth.uid())
    OR public.has_role(auth.uid(), 'platform_admin'::app_role)
  )
);

CREATE POLICY "Managers cancel own pending requests"
ON public.api_setup_requests FOR UPDATE
USING (
  company_id = public.get_user_company_id(auth.uid())
  AND status = 'pending'
)
WITH CHECK (
  company_id = public.get_user_company_id(auth.uid())
  AND status IN ('pending', 'cancelled')
);

CREATE POLICY "Admins manage all requests"
ON public.api_setup_requests FOR ALL
USING (public.has_role(auth.uid(), 'platform_admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'platform_admin'::app_role));
