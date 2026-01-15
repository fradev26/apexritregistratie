-- Add admin verification columns to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS admin_verification_status TEXT DEFAULT 'pending';

ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS admin_notes TEXT;

-- Add comment for clarity
COMMENT ON COLUMN public.companies.admin_verification_status IS 'Admin verification status: pending, verified, flagged';
COMMENT ON COLUMN public.companies.admin_notes IS 'Optional admin notes for internal use';