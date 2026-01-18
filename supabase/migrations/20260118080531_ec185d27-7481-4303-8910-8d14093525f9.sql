-- Change default admin_verification_status from 'pending' to 'verified'
ALTER TABLE public.companies 
ALTER COLUMN admin_verification_status SET DEFAULT 'verified';

COMMENT ON COLUMN public.companies.admin_verification_status IS 'Admin verification status: verified (default), pending, flagged';