-- Add assignments_setup_complete column to companies table
ALTER TABLE public.companies 
ADD COLUMN assignments_setup_complete BOOLEAN DEFAULT false;