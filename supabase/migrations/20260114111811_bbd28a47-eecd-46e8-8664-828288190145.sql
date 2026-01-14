-- Create enum for API providers
CREATE TYPE api_provider AS ENUM ('chiron', 'uber', 'bolt', 'other');

-- Create enum for API environment
CREATE TYPE api_environment AS ENUM ('test', 'production');

-- Create company_api_credentials table
CREATE TABLE public.company_api_credentials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  provider api_provider NOT NULL,
  display_name TEXT, -- For 'other' providers
  client_id TEXT,
  client_secret TEXT,
  api_key TEXT,
  webhook_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  environment api_environment NOT NULL DEFAULT 'test',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  -- Ensure one credential per provider per company
  UNIQUE(company_id, provider, display_name)
);

-- Enable RLS
ALTER TABLE public.company_api_credentials ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Company managers can view their own API credentials"
ON public.company_api_credentials
FOR SELECT
USING (
  company_id = get_user_company_id(auth.uid()) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

CREATE POLICY "Company managers can insert their own API credentials"
ON public.company_api_credentials
FOR INSERT
WITH CHECK (
  company_id = get_user_company_id(auth.uid()) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

CREATE POLICY "Company managers can update their own API credentials"
ON public.company_api_credentials
FOR UPDATE
USING (
  company_id = get_user_company_id(auth.uid()) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

CREATE POLICY "Company managers can delete their own API credentials"
ON public.company_api_credentials
FOR DELETE
USING (
  company_id = get_user_company_id(auth.uid()) 
  OR has_role(auth.uid(), 'platform_admin'::app_role)
);

-- Create trigger for updated_at
CREATE TRIGGER update_company_api_credentials_updated_at
BEFORE UPDATE ON public.company_api_credentials
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();