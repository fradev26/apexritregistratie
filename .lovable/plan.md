# Online Boekingssysteem per Bedrijf

Elke tenant krijgt een vaste, publieke booking-URL en bijhorende iframe-snippet. Bezoekers kunnen zonder login een rit boeken; submit gaat via een security-definer edge function zodat geen enkele anon user direct in `rides` of `customers` kan schrijven.

## Wat de gebruiker krijgt

- **Manager Dashboard → "Online boekingen" tab**: toont de unieke booking-link, een aan/uit-toggle, een copy-knop voor de iframe-snippet, en een live preview.
- **Publieke pagina** `/{lang of root}/book/{slug}`: standalone, embeddable formulier met de huisstijl van APEX (of optioneel een bedrijfslogo) — pickup, dropoff, datum/tijd, optioneel naam+telefoon, automatische prijsberekening en een duidelijke succesmelding met ritnummer.
- **Iframe-snippet** die op gelijk welke website plakt:

```text
<iframe
  src="https://apextracker.be/book/{slug}"
  width="100%"
  height="720"
  style="border:0;max-width:560px;"
  title="Boek een taxi"
  loading="lazy"
></iframe>
```

## Technisch ontwerp

### 1. Database (migratie)

Nieuwe kolommen op `companies`:
- `booking_slug text unique` — URL-veilige slug, automatisch gegenereerd uit `name` (lowercase, koppeltekens, suffix bij collision).
- `booking_enabled boolean default false` — manager moet expliciet activeren.
- `booking_brand_color text` (optioneel, hex).
- `booking_logo_url text` (optioneel).

Nieuwe tabel `public_booking_submissions` (audit + throttling):
- `id, company_id, ride_id (nullable), ip_hash text, user_agent text, created_at, status text`.
- RLS: alleen platform_admin select; insert via service-role in edge function.

Nieuwe RPC `get_public_booking_config(_slug text)` (SECURITY DEFINER, search_path=public): geeft enkel de velden terug die het publieke formulier nodig heeft (`company_id`, `name`, `booking_enabled`, brand color/logo, en de actieve `company_pricing_config` van die tenant). Geen credentials, geen contactgegevens.

Geen nieuwe RLS-policies op `rides`/`customers` — public anon krijgt geen enkele directe write toegang. Alle inserts gaan via de edge function.

### 2. Edge function `public-booking` (verify_jwt = false)

Endpoints:
- `GET ?slug=...` → roept de RPC aan en retourneert tenant-config of 404.
- `POST` met body `{ slug, pickup, dropoff, datetime, customer? }` → valideert met Zod, resolved `company_id` server-side via slug, hasht IP voor throttling (max 5 submissions per IP per 10 min, max 30 per slug per uur), berekent prijs met `calculateRidePrice`, optioneel upsert klant (duplicate-detectie naam + laatste 6 telefoon-cijfers binnen die tenant), insert ride met `created_by_role='public_booking'`, ride_status `draft`, ritnummer via `generateRitnummer`, en logt in `public_booking_submissions`. Retourneert `{ ritnummer }`.
- 503 / nette foutmelding wanneer `booking_enabled = false`, geen pricing config, of throttling raakt.

Slug komt uitsluitend uit de body — nooit `company_id` accepteren van de client. Multi-tenant isolatie blijft gegarandeerd omdat de server zelf de `company_id` resolved en die hard koppelt aan elke insert.

### 3. Routing

Booking-route komt in `SubdomainRouter` te staan **in elk app-type** (`main`, `driver`, `manager`, `admin`) zodat de iframe op elk hostingpatroon werkt:

```text
<Route path="/book/:slug" element={<PublicBookingPage />} />
```

`PublicBookingPage` mount geen `AuthProvider`-afhankelijke logica, geen `SessionTimeoutProvider`-redirect (publieke route blijft open), en zet `<meta name="robots" content="noindex">` zodat embeds niet de SEO-strategie verstoren.

### 4. Componenten

- `src/pages/PublicBookingPage.tsx` — laadt config via edge function GET, toont skeleton/loader, of `BookingNotFound` bij 404, of `BookingDisabled` bij uitgeschakelde tenant.
- `src/components/booking/PublicBookingForm.tsx` — herbruikt `AddressAutocomplete`, `PriceInput`, `useRoute`, `calculateRidePrice`. Compact, mobile-first, knop "Boek nu" met disabled-state tijdens submit, succesmelding met ritnummer + reset.
- `src/components/manager/tabs/ManagerBookingLinkTab.tsx` — toont URL, kopieer-knop, iframe-snippet, enable-toggle, optioneel brand color en logo. Gebruikt bestaande RLS op `companies` (managers kunnen al hun eigen rij updaten).

### 5. Security checklist

- Slug onbekend → edge function antwoordt 404 met generische tekst (geen enumeration leak).
- `booking_enabled = false` → 403 met duidelijke melding.
- Throttling per IP-hash + per slug; spam logging in `public_booking_submissions`.
- Server-side Zod-validatie op alle input (lengtes, e-mail/telefoon-format, datetime in toekomst, max 365 dagen).
- Klant-duplicate check vóór insert om orphan records te beperken; bij ride-insert failure wordt klant niet aangemaakt (transactie via RPC binnen de edge function).
- Geen sensitive velden ooit in de GET-response (geen API credentials, geen interne notities).
- Embed: response stuurt `Content-Security-Policy: frame-ancestors *` (of bewust open) en `X-Frame-Options` wordt **niet** gezet, zodat iframe-embedding op elke host werkt.

### 6. Edge cases

| Scenario | Gedrag |
|---|---|
| Ongeldige slug | `BookingNotFound` pagina, geen tenant-leak |
| Booking disabled | `BookingDisabled` pagina met contactboodschap |
| Geen pricing config | Form toont waarschuwing + laat manuele prijsinvoer toe; submission gemarkeerd `needs_review` |
| Mapbox of edge function down | Inline error + retry-knop, geen silent fail |
| Spam | Throttling response 429 met retry-after |
| Crosstenant manipulatie via DevTools | Onmogelijk: alleen slug in body, server resolved company_id |

### 7. Bestanden

- Migratie: kolommen + tabel + RPC + index op `booking_slug`.
- Edge function: `supabase/functions/public-booking/index.ts`.
- Frontend: `PublicBookingPage`, `PublicBookingForm`, `ManagerBookingLinkTab`, route registratie in 4 plaatsen in `SubdomainRouter.tsx`, manager sidebar entry.
- i18n: nieuwe `public.booking.*` namespace in nl/en/fr.

Wil je dat ik dit zo implementeer? Eventueel extra opties die ik kan meenemen: (a) verplicht e-mailbevestiging vóór ride aangemaakt wordt, (b) reCAPTCHA/Turnstile op het publieke formulier, (c) brand color/logo nu mee of pas in een vervolgstap.
