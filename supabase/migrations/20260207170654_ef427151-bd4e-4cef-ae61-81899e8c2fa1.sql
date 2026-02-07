-- Add columns for ride notes and error marking
ALTER TABLE public.rides 
ADD COLUMN manager_note text,
ADD COLUMN is_error boolean DEFAULT false;