-- Add onboarding tracking columns to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS tour_dismissed BOOLEAN DEFAULT false;