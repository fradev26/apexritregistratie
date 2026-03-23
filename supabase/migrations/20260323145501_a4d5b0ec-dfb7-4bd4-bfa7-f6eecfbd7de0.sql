
-- 1. Extend app_role enum with 'sales'
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'sales';
