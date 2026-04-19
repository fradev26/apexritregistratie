ALTER TABLE public.companies 
  ADD COLUMN IF NOT EXISTS reminder_stage smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reminder_last_sent_at timestamptz;

UPDATE public.companies 
SET reminder_stage = 1, 
    reminder_last_sent_at = onboarding_reminder_sent_at
WHERE onboarding_reminder_sent_at IS NOT NULL 
  AND reminder_stage = 0;