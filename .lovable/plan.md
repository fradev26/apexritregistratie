# Documenten voor vergunningsaanvraag — gekoppeld aan testritten

## Doel

1. De PDF-documenten (Vervoersbewijs + Rittenstaat) gebruiken **de data van de 10 voltooide testritten** (Chiron r3.0), niet van echte productieritten.
2. Documenten zijn pas downloadbaar **nadat de testfase volledig is voltooid** (20 succesvolle berichten = 10 ritten).
3. De klant kan **pas productie-credentials activeren** nadat hij bevestigt dat hij de documenten heeft gedownload en bij de overheid (MOW Vlaanderen) heeft ingediend.

## Huidige situatie

- `ApiTab.tsx` toont de "Documenten voor vergunningsaanvraag"-card zodra credentials opgeslagen zijn, met query die net `ritnummer LIKE 'TEST-%'` **uitsluit** → leeg in de testfase.
- `ChironTestPhase.tsx` toont `ProductionCredentialsForm` direct na 20 succesvolle berichten — niets blokkeert de overstap naar productie.
- Testritten staan in `rides` met `ritnummer` `TEST-...`, `chiron_status='aankomst'`, `is_error=false`.

## Wijzigingen

### 1. Database — `companies` tabel

Nieuwe kolom om indiening bij overheid bij te houden:
- `permit_documents_submitted_at timestamptz null`

Wordt geset wanneer de klant bevestigt dat hij de documenten heeft ingediend. RLS: managers van het bedrijf + platform admins mogen updaten (bestaande policy dekt dit).

### 2. `ApiTab.tsx` — documentenbron en zichtbaarheid

- Query voor `latestRide` / `recentRides` aanpassen: **alleen testritten** ophalen
  - `eq('company_id', companyId)`
  - `eq('chiron_status', 'aankomst')`
  - `or('is_error.eq.false,is_error.is.null')`
  - `like('ritnummer', 'TEST-%')` (i.p.v. `.not(... LIKE 'TEST-%')`)
  - `limit(10)`, geordend op `end_time desc`
- Documenten-card alleen renderen wanneer `chironCredential?.test_phase_completed_at` **of** `progress.successfulMessages >= 20` waar is. Anders verbergen (of een uitleg-card tonen: "Documenten komen beschikbaar na de testfase").
- Card-CTA's blijven `downloadVervoersbewijs` / `downloadRittenstaat` met dezelfde mapping; bij download `companies.permit_documents_downloaded_at` mag, maar is niet nodig — het indieningsmoment is de gating.

### 3. `ChironTestPhase.tsx` — gating naar productie

Tussen "testfase voltooid" en `ProductionCredentialsForm`:

- Lees `companies.permit_documents_submitted_at`.
- Als `null`: toon een **gating-card** "Vergunningsaanvraag indienen":
  - Korte uitleg + 2 download-knoppen (zelfde acties als documenten-card in ApiTab — herbruik via prop of duplicatie van de twee buttons).
  - Checkbox "Ik bevestig dat ik de documenten heb ingediend bij MOW Vlaanderen voor mijn vergunningsaanvraag".
  - Button "Bevestig indiening" → update `companies.permit_documents_submitted_at = now()`.
  - `ProductionCredentialsForm` wordt **niet** gerenderd zolang dit `null` is.
- Als gevuld: gewone flow, `ProductionCredentialsForm` zichtbaar, met kleine groene bevestiging "Vergunningsaanvraag ingediend op {datum}".

### 4. Admin preview

Admins in `isAdminPreview` mogen ook bevestigen (zelfde knop), zodat ze klanten end-to-end kunnen onboarden.

### 5. i18n

Nieuwe NL/EN/FR sleutels onder `manager.permitSubmission.*`: titel, beschrijving, checkbox-label, knopteksten, succes-toast, "ingediend op" badge.

## Acceptatiecriteria

- Documenten-card is leeg/verborgen vóór 20 succesvolle testberichten.
- Na voltooien testfase: PDF's bevatten data van de 10 testritten (TEST-ritnummers, juiste bestuurder/voertuig).
- Productie-credentials form is onbereikbaar tot de klant de indiening bevestigt.
- Na bevestiging is `companies.permit_documents_submitted_at` gevuld en kan productie geactiveerd worden.
- Bestaande Stripe/manual-subscription/onboarding flows blijven onaangetast.

## Technische details

Bestanden:
- migratie: `ALTER TABLE public.companies ADD COLUMN permit_documents_submitted_at timestamptz`
- `src/components/manager/tabs/ApiTab.tsx` — ride-query + conditionele render documenten-card
- `src/components/manager/tabs/api/ChironTestPhase.tsx` — gating-card + state load van `permit_documents_submitted_at`
- nieuw klein component `src/components/manager/tabs/api/PermitSubmissionGate.tsx` (downloadknoppen + checkbox + bevestig-actie)
- `src/i18n/locales/{nl,en,fr}.json` — nieuwe `manager.permitSubmission.*` keys
