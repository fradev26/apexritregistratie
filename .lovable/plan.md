## Doel

Voeg onder de embed-snippet in `ManagerBookingLinkTab` een commerciële lead-sectie toe waarmee bedrijven een website kunnen aanvragen. Lead wordt opgeslagen in een nieuwe `website_leads` tabel en er wordt een notificatiemail gestuurd naar het admin-adres.

## 1. Database

Nieuwe tabel `public.website_leads`:

| kolom | type | nullable | default |
|---|---|---|---|
| id | uuid | nee | gen_random_uuid() |
| company_name | text | nee | — |
| contact_name | text | nee | — |
| email | text | nee | — |
| phone | text | ja | — |
| message | text | ja | — |
| tenant_id | uuid | ja | — (verwijst logisch naar `companies.id`) |
| status | text | nee | `'new'` |
| user_agent | text | ja | — |
| ip_hash | text | ja | — |
| created_at | timestamptz | nee | now() |

**RLS**:
- INSERT: `anon` + `authenticated` mogen invoegen, maar alleen rijen met `status = 'new'` (geen status-spoofing). Voor anti-spam hergebruiken we `check_registration_rate_limit()` (max 10 inserts / 10 min globaal voor anon).
- SELECT/UPDATE/DELETE: alleen `platform_admin`.

Geen triggers nodig (geen state machine).

## 2. Edge function `submit-website-lead`

`verify_jwt = false` (publiek bereikbaar; tenant_id wordt enkel meegegeven als de submit vanuit een ingelogde manager komt).

Validatie met Zod:
- `company_name`: 1–150 chars
- `contact_name`: 1–120 chars
- `email`: geldig e-mailadres, max 255
- `phone`: optioneel, max 40
- `message`: optioneel, max 1000
- `website` (honeypot): moet leeg zijn, anders 200 OK zonder insert

Server-side anti-spam:
- Honeypot veld
- IP hash (sha256 van `x-forwarded-for` + dag) opgeslagen voor admin-inzicht
- Rate limit via bestaande `check_registration_rate_limit()` policy

Na succesvolle insert: optioneel mail via bestaande `send-transactional-email` of `send-contact-email` naar `ADMIN_NOTIFICATION_EMAIL` (gebruik bestaande `RESEND_API_KEY` flow — nagaan welke functie reeds bestaat en hergebruiken).

Response: `{ ok: true }` of `{ error: string }` met passende status.

## 3. Frontend

Nieuw component `src/components/manager/WebsiteLeadCta.tsx`:
- Card direct onder de embed-snippet card in `ManagerBookingLinkTab`, met visuele scheiding (border + Sparkles/Globe icon header).
- Titel: "Geen website? Wij bouwen er één voor jouw taxibedrijf"
- Subtekst: 2 zinnen over integratie met booking + snel online.
- React Hook Form + Zod schema (zelfde regels als server).
- Velden: Bedrijfsnaam*, Contactpersoon*, E-mail*, Telefoon, Opmerkingen, plus verborgen honeypot input (`name="website"`, `tabIndex={-1}`, `aria-hidden`, `autocomplete="off"`, off-screen).
- Pre-fill bedrijfsnaam/email vanuit huidige `companies` rij (al in scope via `companyId`).
- CTA-knop: "Website aanvragen", `disabled` tijdens submit, spinner bij loading → voorkomt dubbele submits.
- Bij succes: success-state in de card ("Bedankt! We nemen snel contact met je op.") + sonner toast. Form wordt vervangen door bevestiging.
- Bij fout: sonner `toast.error` met duidelijke melding + knop blijft beschikbaar voor retry.

Aanroep via `supabase.functions.invoke('submit-website-lead', { body })`.

`tenant_id` = `companyId` prop (manager-context, dus altijd aanwezig hier).

## 4. Integratie in `ManagerBookingLinkTab.tsx`

Render `<WebsiteLeadCta companyId={companyId} />` direct onder de bestaande embed-card (boven de Huisstijl-card), met `mt-6` spacing.

## 5. i18n

Nieuwe keys onder `managerBookingLink.websiteLead.*` in `nl.json`, `en.json`, `fr.json` (titel, subtekst, labels, CTA, success, error).

## 6. Edge cases

- Dubbele submit: knop disabled + locale `submitting` flag.
- Netwerkfout: `try/catch` rond invoke → toast.error met retry-mogelijkheid (form blijft ingevuld).
- Spam: honeypot + globale rate limit policy.
- Geen impact op bestaande booking-flow (puur additieve UI + nieuwe tabel/function).

## Bestanden

Nieuw:
- migratie: `website_leads` tabel + RLS policies
- `supabase/functions/submit-website-lead/index.ts`
- `src/components/manager/WebsiteLeadCta.tsx`

Aangepast:
- `src/components/manager/tabs/ManagerBookingLinkTab.tsx` (render CTA)
- `src/i18n/locales/{nl,en,fr}.json` (vertaalsleutels)
