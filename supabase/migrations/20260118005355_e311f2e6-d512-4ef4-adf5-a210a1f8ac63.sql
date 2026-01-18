-- Voeg exploitatievergunning nummer toe aan companies
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS exploitatievergunning_nummer TEXT;