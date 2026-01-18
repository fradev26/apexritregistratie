-- Create table for tracking Chiron test rides
CREATE TABLE public.chiron_test_rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ritnummer TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('vertrek', 'aankomst')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  chiron_response JSONB,
  success BOOLEAN NOT NULL DEFAULT false,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, ritnummer, status)
);

-- Add index for faster queries
CREATE INDEX idx_chiron_test_rides_company ON public.chiron_test_rides(company_id);

-- Enable RLS
ALTER TABLE public.chiron_test_rides ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Company managers can view their test rides"
  ON public.chiron_test_rides FOR SELECT
  USING (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Company managers can insert test rides"
  ON public.chiron_test_rides FOR INSERT
  WITH CHECK (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Company managers can update their test rides"
  ON public.chiron_test_rides FOR UPDATE
  USING (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Company managers can delete their test rides"
  ON public.chiron_test_rides FOR DELETE
  USING (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'platform_admin'::app_role));

-- Add test_phase_completed_at column to company_api_credentials
ALTER TABLE public.company_api_credentials
ADD COLUMN test_phase_completed_at TIMESTAMPTZ;

COMMENT ON TABLE public.chiron_test_rides IS 'Tracks test rides sent to Chiron TEST environment during API configuration';
COMMENT ON COLUMN public.company_api_credentials.test_phase_completed_at IS 'Timestamp when the test phase was completed (10/10 successful messages)';