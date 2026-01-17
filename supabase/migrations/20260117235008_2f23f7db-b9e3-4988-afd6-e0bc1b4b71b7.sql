-- Add is_internal column to companies table for free unlimited subscriptions
ALTER TABLE public.companies ADD COLUMN is_internal BOOLEAN DEFAULT FALSE;

-- Mark Frades BV as internal company (free unlimited subscription)
UPDATE public.companies 
SET is_internal = TRUE 
WHERE id = '5460c36c-0121-4310-b6e1-04fe71574fac';