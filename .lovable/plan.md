

# Plan: Admin Recensie Management Systeem

## Samenvatting

Dit plan implementeert een volledig beheersbaar recensiesysteem waarmee platform-admins via het admin dashboard:
1. De testimonials sectie zichtbaar/onzichtbaar kunnen maken op de landing page
2. Recensies kunnen toevoegen, bewerken en verwijderen
3. De volgorde van recensies kunnen aanpassen via drag-and-drop
4. Externe recensieplatforms kunnen koppelen (Google Reviews, Trustpilot)
5. Per recensie de zichtbaarheid kunnen beheren

---

## Fase 1: Database Structuur

### 1.1 Nieuwe Tabellen

**Tabel: `testimonials`**
```text
+---------------------+------------------------+----------------------------------+
| Kolom               | Type                   | Beschrijving                     |
+---------------------+------------------------+----------------------------------+
| id                  | uuid (PK)              | Unieke identifier                |
| quote_nl            | text                   | Quote in Nederlands              |
| quote_en            | text                   | Quote in Engels                  |
| quote_fr            | text                   | Quote in Frans                   |
| company_name        | text                   | Bedrijfsnaam (geanonimiseerd)    |
| location            | text                   | Locatie (stad)                   |
| role                | text                   | Rol (Eigenaar, Manager, etc.)    |
| source              | text (nullable)        | Bron: 'manual', 'google', etc.   |
| external_url        | text (nullable)        | Link naar originele review       |
| rating              | integer (nullable)     | Sterren (1-5, optioneel)         |
| is_visible          | boolean                | Zichtbaar op website             |
| display_order       | integer                | Volgorde in weergave             |
| created_at          | timestamptz            | Aangemaakt op                    |
| updated_at          | timestamptz            | Laatst gewijzigd                 |
+---------------------+------------------------+----------------------------------+
```

**Tabel: `site_settings`**
```text
+---------------------+------------------------+----------------------------------+
| Kolom               | Type                   | Beschrijving                     |
+---------------------+------------------------+----------------------------------+
| id                  | uuid (PK)              | Unieke identifier                |
| key                 | text (unique)          | Setting naam                     |
| value               | jsonb                  | Setting waarde                   |
| updated_at          | timestamptz            | Laatst gewijzigd                 |
| updated_by          | uuid (FK)              | Admin die wijzigde               |
+---------------------+------------------------+----------------------------------+
```

### 1.2 RLS Policies

- **SELECT op testimonials**: Publiek toegankelijk (voor landing page)
- **INSERT/UPDATE/DELETE op testimonials**: Alleen platform_admin
- **site_settings**: SELECT publiek voor specifieke keys, alle mutaties alleen platform_admin

---

## Fase 2: Admin Dashboard - Recensies Tab

### 2.1 Nieuwe Tab Toevoegen

**Bestand:** `src/components/admin/AdminLayout.tsx`

Toevoegen van een 5e tab "Recensies" met MessageSquareQuote icoon.

### 2.2 Recensies Tab Component

**Nieuw bestand:** `src/components/admin/tabs/TestimonialsTab.tsx`

**Inhoud:**
- **Master Toggle**: Schakelaar om testimonials sectie globaal aan/uit te zetten
- **Recensie Lijst**: Tabel met alle recensies, sorteerbaar via drag-and-drop
- **Acties per recensie**: Bewerken, Zichtbaarheid toggle, Verwijderen
- **Toevoegen knop**: Opent dialog voor nieuwe recensie

```text
+----------------------------------------------------------------+
| 📝 Recensies Beheer                                             |
+----------------------------------------------------------------+
| [🔘 Testimonials Sectie Tonen]  [+ Nieuwe Recensie]            |
+----------------------------------------------------------------+
| Platform Koppeling: [Google Reviews ▼] [Koppelen]              |
+----------------------------------------------------------------+
|                                                                |
| ≡ | Quote (NL)              | Bedrijf  | Locatie | Zichtbaar |☰|
|---|-------------------------|----------|---------|-----------|--|
| ⋮ | "Sinds we APEX..."     | Taxi ABC | Antwerp | ✓         |🗑|
| ⋮ | "De setup duurde..."   | Taxi XYZ | Gent    | ✓         |🗑|
| ⋮ | "Eindelijk een..."     | Taxi 123 | Brussel | ○         |🗑|
+----------------------------------------------------------------+
```

### 2.3 Recensie Form Dialog

**Nieuw bestand:** `src/components/admin/dialogs/TestimonialFormDialog.tsx`

Formulier met velden:
- Quote (NL/EN/FR) - 3 tekstgebieden met tabs
- Bedrijfsnaam
- Locatie (dropdown of vrij tekst)
- Rol (Eigenaar, Manager, Chauffeur, etc.)
- Bron (Handmatig, Google, Trustpilot)
- Externe URL (optioneel)
- Beoordeling (1-5 sterren, optioneel)
- Zichtbaar (toggle)

---

## Fase 3: Platform Integratie (Externe Reviews)

### 3.1 Google Reviews / Trustpilot UI

**Component:** Binnen TestimonialsTab

- Dropdown met ondersteunde platforms: Google, Trustpilot
- Instructie-tekst hoe een widget-URL of Place ID te verkrijgen
- Input veld voor configuratie
- Opslaan in `site_settings` tabel

**Opmerking:** Volledige API-integratie (automatisch reviews ophalen) vereist API keys en valt buiten deze fase. Dit biedt een handmatige workflow waar admins externe reviews kunnen kopiëren.

---

## Fase 4: Frontend Aanpassingen

### 4.1 Hook voor Testimonials

**Nieuw bestand:** `src/hooks/useTestimonials.ts`

```text
Functionaliteit:
- Haalt zichtbare testimonials op uit database
- Fallback naar i18n als database leeg is
- Haalt site_settings op voor visibility toggle
- Caching via React Query
```

### 4.2 TestimonialsSection Update

**Bestand:** `src/components/onboarding/TestimonialsSection.tsx`

Wijzigingen:
- Gebruik `useTestimonials` hook in plaats van i18n
- Render niets als sectie uitgeschakeld is via site_settings
- Ondersteuning voor rating sterren (indien aanwezig)
- Ondersteuning voor externe bron badge

---

## Fase 5: Edge Function voor Publieke Data

### 5.1 Update get-public-stats of Nieuwe Endpoint

**Bestand:** `supabase/functions/get-public-stats/index.ts`

Toevoegen aan response (of apart endpoint):
```text
{
  "testimonials_visible": true,
  "testimonials": [
    {
      "quote": "...",
      "company": "...",
      "location": "...",
      "role": "...",
      "rating": 5,
      "source": "google"
    }
  ]
}
```

---

## Technische Details

### Nieuwe Bestanden

| Bestand | Beschrijving |
|---------|-------------|
| `src/components/admin/tabs/TestimonialsTab.tsx` | Hoofdtab voor recensiebeheer |
| `src/components/admin/dialogs/TestimonialFormDialog.tsx` | Formulier voor toevoegen/bewerken |
| `src/hooks/useTestimonials.ts` | Hook voor frontend testimonials data |
| `src/hooks/useAdminTestimonials.ts` | Hook voor admin CRUD operaties |

### Bestaande Bestanden Aanpassen

| Bestand | Wijziging |
|---------|-----------|
| `src/components/admin/AdminLayout.tsx` | 5e tab toevoegen |
| `src/components/onboarding/TestimonialsSection.tsx` | Database-driven maken |
| `supabase/functions/get-public-stats/index.ts` | Testimonials toevoegen |

### Database Migratie

```sql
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

-- RLS Policies
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Publiek lezen testimonials
CREATE POLICY "Public can view visible testimonials"
  ON public.testimonials FOR SELECT
  USING (is_visible = true);

-- Admin volledig beheer
CREATE POLICY "Admins can manage testimonials"
  ON public.testimonials FOR ALL
  USING (has_role(auth.uid(), 'platform_admin'));

-- Site settings policies
CREATE POLICY "Public can read specific settings"
  ON public.site_settings FOR SELECT
  USING (key IN ('testimonials_visible', 'review_platform'));

CREATE POLICY "Admins can manage settings"
  ON public.site_settings FOR ALL
  USING (has_role(auth.uid(), 'platform_admin'));
```

---

## Drag-and-Drop Volgorde

De volgorde wordt beheerd via het `display_order` veld:
- Bij drag-and-drop: update display_order van alle gewijzigde items
- Nieuwe items krijgen hoogste order + 1
- Optioneel: debounced save naar database

---

## Seed Data

Initiële data uit huidige i18n wordt gemigreerd naar database:

```sql
INSERT INTO public.testimonials (quote_nl, quote_en, quote_fr, company_name, location, role, display_order)
VALUES 
  ('Sinds we APEX Tracker gebruiken...', 'Since we started using APEX Tracker...', 'Depuis que nous utilisons APEX Tracker...', 'Taxibedrijf', 'Antwerpen', 'Eigenaar', 1),
  ('De setup duurde nog geen uur...', 'Setup took less than an hour...', 'La configuration a pris moins...', 'Taxibedrijf', 'Gent', 'Manager', 2),
  ('Eindelijk een systeem...', 'Finally a system...', 'Enfin un système...', 'Taxibedrijf', 'Brussel', 'Eigenaar', 3);

INSERT INTO public.site_settings (key, value)
VALUES ('testimonials_visible', '{"enabled": true}');
```

---

## Prioriteitsvolgorde

| # | Item | Impact | Effort |
|---|------|--------|--------|
| 1 | Database tabellen + RLS | Hoog | Laag |
| 2 | TestimonialsTab in admin | Hoog | Gemiddeld |
| 3 | Testimonial Form Dialog | Hoog | Gemiddeld |
| 4 | Visibility toggle (master) | Hoog | Laag |
| 5 | Frontend hook + component update | Hoog | Laag |
| 6 | Drag-and-drop volgorde | Gemiddeld | Gemiddeld |
| 7 | Platform koppeling UI | Laag | Laag |

---

## Resultaat

Na implementatie kan een platform admin:
- Met één klik de testimonials sectie in/uitschakelen
- Recensies toevoegen met meertalige quotes
- Per recensie de zichtbaarheid beheren
- De volgorde aanpassen via drag-and-drop
- Externe reviewplatforms configureren voor toekomstige integratie

