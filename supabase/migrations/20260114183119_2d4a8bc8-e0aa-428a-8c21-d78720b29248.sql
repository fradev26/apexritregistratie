-- Voeg feedback/review kolommen toe aan alle document tabellen
ALTER TABLE public.company_documents 
ADD COLUMN IF NOT EXISTS admin_feedback TEXT,
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS reviewed_by UUID;

ALTER TABLE public.driver_documents 
ADD COLUMN IF NOT EXISTS admin_feedback TEXT,
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS reviewed_by UUID;

ALTER TABLE public.vehicle_documents 
ADD COLUMN IF NOT EXISTS admin_feedback TEXT,
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS reviewed_by UUID;

-- Indexen voor snelle queries op pending documenten
CREATE INDEX IF NOT EXISTS idx_company_documents_status ON public.company_documents(status);
CREATE INDEX IF NOT EXISTS idx_driver_documents_status ON public.driver_documents(status);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_status ON public.vehicle_documents(status);