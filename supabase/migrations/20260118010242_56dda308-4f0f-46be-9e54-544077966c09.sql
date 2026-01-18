-- Voeg kolommen toe voor handmatige bevestiging van setup stappen
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS vehicles_setup_complete BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS drivers_setup_complete BOOLEAN DEFAULT FALSE;