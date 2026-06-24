
-- Add billing_provider setting (global) and allow authenticated users to read it
INSERT INTO public.site_settings (key, value)
VALUES ('billing_provider', '{"provider":"stripe"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Replace public-read policy to include billing_provider
DROP POLICY IF EXISTS "Public can read specific settings" ON public.site_settings;
CREATE POLICY "Public can read specific settings" ON public.site_settings
  FOR SELECT
  USING (key = ANY (ARRAY['testimonials_visible','review_platform','billing_provider']));
