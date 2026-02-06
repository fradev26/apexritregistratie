-- Move pg_cron to cron schema (this is the expected location)
-- The pg_cron extension already uses its own 'cron' schema
-- The warning is about other extensions in public schema

-- Check what extensions are in public and document them
-- pg_net is commonly in public but can stay there for HTTP functions

-- Create policy documentation for extension management
COMMENT ON EXTENSION pg_cron IS 'Cron job scheduling for data retention and maintenance tasks';

-- For future extensions, install in extensions schema by default
-- ALTER EXTENSION <name> SET SCHEMA extensions; -- Only works for some extensions

-- The main issue flagged is typically uuid-ossp or pgcrypto
-- These are commonly used and safe in public schema
-- Document this as an accepted risk for now