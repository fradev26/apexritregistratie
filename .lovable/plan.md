## Scope

Branding wordt toegepast op de **publieke booking pagina** (`/book/{slug}`) en de **iframe-embed** (zelfde pagina). De interne manager/driver/admin dashboards behouden de bestaande APEX-huisstijl (consistente product-UI). Het optionele logo wordt ook gebruikt op het vervoersbewijs (PDF).

## 1. Datamodel

Nieuwe dedicated tabel `public.tenant_branding` (1 record per company, PK = `company_id`):

```
company_id     uuid PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE
color_preset   branding_preset NOT NULL DEFAULT 'default'
custom_colors  jsonb NULL           -- alleen ingevuld als preset = 'custom'
logo_url       text NULL
updated_at     timestamptz NOT NULL DEFAULT now()
```

- Enum `branding_preset`: `default` | `blue` | `mono` | `dark` | `custom`.
- UNIQUE-garantie via PK ⇒ géén duplicates mogelijk.
- Trigger `update_updated_at_column` op UPDATE.
- Bestaande kolommen `companies.booking_brand_color` / `booking_logo_url` worden **gemigreerd** naar `tenant_branding` (eenmalige seed in dezelfde migratie) en kunnen later opgeruimd worden — voor nu blijven ze staan om backward compat te garanderen. RPC `get_public_booking_config` wordt aangepast om uitsluitend uit `tenant_branding` te lezen (met fallback).

### RLS

- Manager/admin van eigen company: SELECT/INSERT/UPDATE/DELETE op eigen `tenant_branding` rij (`company_id = get_user_company_id(auth.uid())` of `has_role(..., 'platform_admin')`).
- Public read gebeurt via SECURITY DEFINER RPC `get_public_booking_config` → géén directe public SELECT policy nodig.

### Storage

- Nieuwe public bucket `tenant-branding` (public lees, RLS write).
- Pad-conventie: `{company_id}/logo.{ext}`.
- RLS: alleen managers van die company mogen INSERT/UPDATE/DELETE op eigen prefix; admins overal.

## 2. Color presets (centraal)

Nieuw bestand `src/lib/brandingPresets.ts` exporteert:

```ts
export type BrandingPreset = 'default' | 'blue' | 'mono' | 'dark' | 'custom';
export interface BrandingTokens {
  primary: string;     // HSL triplet "H S% L%"
  secondary: string;
  accent: string;
  background: string;
  foreground: string;
}
export const BRANDING_PRESETS: Record<Exclude<BrandingPreset,'custom'>, BrandingTokens>;
```

Presets:
- `default` (huidig groen)
- `blue` (zakelijk blauw)
- `mono` (zwart/wit, hoge contrast)
- `dark` (donker thema)

`custom_colors` JSON volgt exact dezelfde shape als `BrandingTokens`.

## 3. Manager UI

Uitbreiding van `ManagerBookingLinkTab.tsx` (sectie "Huisstijl" boven de bestaande slug/snippet sectie):

1. **Preset selector** — 4 visuele kleurenkaarten (radio) met live swatch-preview.
2. **Logo uploader** — `<input type=file accept="image/png,image/jpeg,image/svg+xml">`, max 2 MB, validatie type/grootte client-side, upload via Supabase Storage SDK naar bucket `tenant-branding`. Toon preview + verwijderknop.
3. **Live preview** — bestaande iframe onderaan refresht na save (key prop) zodat de tenant direct ziet hoe het oogt.
4. Save → upsert `tenant_branding` (één rij), toast feedback.

Geen "custom kleurpicker" UI in eerste release (preset = `custom` blijft bestaan in datamodel maar UI exposeert alleen presets, conform vraag #2).

## 4. Toepassing in publieke booking-UI

`PublicBookingPage.tsx`:
- Vervang huidige `hexToHslTriplet(brand_color)` flow door:
  - Lees `branding.preset` + `branding.custom_colors` + `logo_url` uit response.
  - Resolve tokens: `presetTokens = preset === 'custom' ? custom_colors : BRANDING_PRESETS[preset]`.
  - Zet als CSS-vars **scoped op de page-wrapper** (`<main style={cssVars}>`):
    `--primary`, `--secondary`, `--accent`, `--background`, `--foreground`, `--ring`.
- Logo: gebruik `branding.logo_url` met fallback op APEX standaardlogo (bestaande asset). `loading="lazy"` op `<img>`.

`PublicBookingForm.tsx`:
- Verwijder de oude `document.documentElement.style.setProperty(...)` die globaal lekt — branding wordt enkel scoped op de page-wrapper toegepast (multi-tenant veiligheid).

`get_public_booking_config(_slug)` RPC return-shape uitbreiden:
```json
{
  "company_id": "...",
  "company_name": "...",
  "enabled": true,
  "branding": {
    "preset": "blue",
    "custom_colors": null,
    "logo_url": "https://.../logo.png"
  },
  "pricing": { ... }
}
```
Backward-compat: oude velden `brand_color` / `logo_url` blijven mee-gestuurd (mapped uit branding) tot de frontend volledig over is.

## 5. Vervoersbewijs (PDF)

`src/lib/rideDocuments.ts` ontvangt optioneel `logoUrl` (string of base64). Wanneer aanwezig: `doc.addImage(...)` rechtsboven, anders huidige header. Manager-side: `RidesTab.tsx` haalt eenmalig `tenant_branding.logo_url` van eigen company en geeft door bij `downloadVervoersbewijs`.

## 6. Caching & performance

- React Query (of bestaande `useState/useEffect` patroon) cached `branding` config per slug 5 min in-memory.
- Edge function `public-booking` GET is reeds publiek + snel; geen extra cache nodig (DB call is goedkoop). Optioneel: 60s edge-side memo zoals `public-maps-proxy` al doet.
- Logo `<img loading="lazy">` + `decoding="async"`.

## 7. Fallback gedrag

| Situatie                          | Gedrag                                       |
|-----------------------------------|----------------------------------------------|
| Geen `tenant_branding` rij        | RPC retourneert `{ preset: 'default', logo_url: null }` |
| `logo_url` 404 / load error       | `<img onError>` toont APEX fallback-logo     |
| Upload faalt (size/type/network)  | Toast met i18n-key + form blijft bewerkbaar  |
| Manager verwijdert logo           | Storage object delete + `logo_url = null` → fallback |
| Custom colors leeg bij `custom`   | Server gebruikt `default` tokens             |

## 8. Multi-tenant veiligheid

- Branding wordt **uitsluitend** geserveerd via `get_public_booking_config(_slug)` (SECURITY DEFINER, één company per call).
- CSS-vars worden **gescoped** op de booking-wrapper, nooit op `:root` → branding van tenant A kan tenant B's iframe niet beïnvloeden.
- Storage paden zijn `{company_id}/...` met RLS-policy zodat managers nooit naar andermans pad kunnen schrijven.
- RPC valideert dat `company_id` exact uit de slug-lookup komt (geen client-input).

## 9. i18n

Nieuwe keys onder `managerBookingLink.branding.*` in NL/EN/FR (preset-namen, upload-labels, errors).

## 10. Bestanden (overzicht wijzigingen)

**Nieuw**
- Migratie: enum `branding_preset`, table `tenant_branding`, RLS, storage bucket + policies, seed uit `companies.booking_*`, gewijzigde RPC `get_public_booking_config`.
- `src/lib/brandingPresets.ts`
- `src/components/manager/branding/BrandingPresetPicker.tsx`
- `src/components/manager/branding/LogoUploader.tsx`
- `src/hooks/useTenantBranding.ts` (manager-side query/upsert)

**Aangepast**
- `src/components/manager/tabs/ManagerBookingLinkTab.tsx` (sectie Huisstijl)
- `src/pages/PublicBookingPage.tsx` (scoped CSS-vars + logo fallback)
- `src/components/booking/PublicBookingForm.tsx` (verwijder global style mutation)
- `src/lib/rideDocuments.ts` (optioneel logo)
- `src/components/manager/tabs/RidesTab.tsx` + `ApiTab.tsx` (logo doorgeven)
- `supabase/functions/public-booking/index.ts` (nieuwe response shape)
- `src/i18n/locales/{nl,en,fr}.json`

## Beperkingen / niet in scope

- Geen branding-toepassing op interne dashboards (manager/driver/admin) — die houden APEX-huisstijl (zoals jouw scope §1 expliciet).
- Geen aparte custom-kleurenpicker in de UI; `custom` enum-waarde blijft beschikbaar voor toekomstige uitbreiding.
- Geen typografie/font-customisatie in deze iteratie.
