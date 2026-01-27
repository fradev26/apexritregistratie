-- Testimonials tabel
CREATE TABLE public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_nl TEXT NOT NULL,
  quote_en TEXT NOT NULL,
  quote_fr TEXT NOT NULL,
  company_name TEXT NOT NULL,
  location TEXT NOT NULL,
  role TEXT NOT NULL,
  source TEXT DEFAULT 'manual',
  external_url TEXT,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  is_visible BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Site settings tabel
CREATE TABLE public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Testimonials: Publiek lezen zichtbare items
CREATE POLICY "Public can view visible testimonials"
  ON public.testimonials FOR SELECT
  USING (is_visible = true);

-- Testimonials: Admin volledig beheer (SELECT all, INSERT, UPDATE, DELETE)
CREATE POLICY "Admins can select all testimonials"
  ON public.testimonials FOR SELECT
  USING (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can insert testimonials"
  ON public.testimonials FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can update testimonials"
  ON public.testimonials FOR UPDATE
  USING (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can delete testimonials"
  ON public.testimonials FOR DELETE
  USING (has_role(auth.uid(), 'platform_admin'));

-- Site settings: Publiek lezen specifieke keys
CREATE POLICY "Public can read specific settings"
  ON public.site_settings FOR SELECT
  USING (key IN ('testimonials_visible', 'review_platform'));

-- Site settings: Admin volledig beheer
CREATE POLICY "Admins can select all settings"
  ON public.site_settings FOR SELECT
  USING (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can insert settings"
  ON public.site_settings FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can update settings"
  ON public.site_settings FOR UPDATE
  USING (has_role(auth.uid(), 'platform_admin'));

CREATE POLICY "Admins can delete settings"
  ON public.site_settings FOR DELETE
  USING (has_role(auth.uid(), 'platform_admin'));

-- Trigger voor updated_at
CREATE TRIGGER update_testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Seed data: initiële testimonials
INSERT INTO public.testimonials (quote_nl, quote_en, quote_fr, company_name, location, role, display_order, is_visible)
VALUES 
  ('Sinds we APEX Tracker gebruiken, hoeven we ons geen zorgen meer te maken over Chiron-compliance. Alles wordt automatisch geregistreerd.', 'Since we started using APEX Tracker, we no longer have to worry about Chiron compliance. Everything is automatically registered.', 'Depuis que nous utilisons APEX Tracker, nous n''avons plus à nous soucier de la conformité Chiron. Tout est automatiquement enregistré.', 'Taxibedrijf', 'Antwerpen', 'Eigenaar', 1, true),
  ('De setup duurde nog geen uur. Onze chauffeurs hadden de app dezelfde dag nog onder de knie.', 'Setup took less than an hour. Our drivers mastered the app the same day.', 'La configuration a pris moins d''une heure. Nos chauffeurs ont maîtrisé l''application le jour même.', 'Taxibedrijf', 'Gent', 'Manager', 2, true),
  ('Eindelijk een systeem dat gewoon werkt. Geen gedoe, geen stress bij controles.', 'Finally a system that just works. No hassle, no stress during inspections.', 'Enfin un système qui fonctionne simplement. Pas de tracas, pas de stress lors des contrôles.', 'Taxibedrijf', 'Brussel', 'Eigenaar', 3, true);

-- Seed data: initiële site settings
INSERT INTO public.site_settings (key, value)
VALUES ('testimonials_visible', '{"enabled": true}');