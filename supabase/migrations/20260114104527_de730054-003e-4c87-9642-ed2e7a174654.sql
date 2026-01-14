-- Create company_registrations table for pending applications
CREATE TABLE public.company_registrations (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    company_name TEXT NOT NULL,
    kbo_number TEXT NOT NULL,
    btw_number TEXT,
    contact_name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_registrations ENABLE ROW LEVEL SECURITY;

-- Anyone can submit a registration (no auth required)
CREATE POLICY "Anyone can submit registration"
ON public.company_registrations
FOR INSERT
WITH CHECK (true);

-- Only platform admins can view registrations
CREATE POLICY "Platform admins can view registrations"
ON public.company_registrations
FOR SELECT
USING (has_role(auth.uid(), 'platform_admin'::app_role));

-- Only platform admins can update registrations
CREATE POLICY "Platform admins can update registrations"
ON public.company_registrations
FOR UPDATE
USING (has_role(auth.uid(), 'platform_admin'::app_role));

-- Only platform admins can delete registrations
CREATE POLICY "Platform admins can delete registrations"
ON public.company_registrations
FOR DELETE
USING (has_role(auth.uid(), 'platform_admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_company_registrations_updated_at
BEFORE UPDATE ON public.company_registrations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();