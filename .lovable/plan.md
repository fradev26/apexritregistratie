# Homepage Content & Copywriting Plan — APEX Tracker

## 1. Analyse huidige homepage

De huidige `/` (`OnboardingPage.tsx`) is sterk Chiron-registratie gericht maar mist of misrepresenteert recente productupdates:

| Sectie | Probleem |
|---|---|
| `HeroSection` | Headline "Chiron Taxi Software" focust enkel op registratie. Geen vermelding van dispatch, billing, Peppol, offline-first. |
| `SolutionSection` | 3 pillars (Realtime / Offline / Dashboard) — verouderd. Dispatch + Klantenbeheer + Billing ontbreken. |
| `ManagerWorkflowSection` | Bevat "Omzetrapportage" — strijdt met memory `minimalist-compliance-focus` (geen revenue tracking in UI). Mist Dispatch, Klanten CRM, Billing/Peppol, Branding. |
| `DriverAppSection` | Spreekt over "Grote START/STOP knop" — verouderd. Huidige driver app is dispatch-UI met online toggle, ride pool, FAB quick-book, automatische GPS-distance. |
| `ChironExplainerSection` | Klopt grotendeels, maar mist idempotency, audit log (`chiron_api_calls`), state machine. |
| `WhyApexSection` | Vergelijkt op pricing/dashboard/offline. Mist Belgische billing/Peppol/Stripe als USP. |
| `PricingSection` | Recent gefixt (per voertuig). OK, maar billing-flow uitleg ontbreekt. |
| Trust messaging | Geen vermelding van Peppol e-facturatie, audit-ready logging, of state-machine betrouwbaarheid. |

## 2. Nieuwe positionering

**One-liner:**
> APEX Tracker — het Chiron-ready taxicompliance & dispatch platform voor Belgische taxibedrijven.

**Drie pijlers van de positionering:**
1. **Compliance-core** — Chiron real-time, audit log, foutdetectie, Peppol e-facturatie.
2. **Dispatch & operations** — live ritbeheer, klanten-CRM, vlootbeheer.
3. **Offline-first chauffeur app** — werkt zonder netwerk, sync zodra online.

## 3. Hero sectie (nieuw, boven de vouw)

**Badge:** `Chiron-ready · Peppol-compatible · Belgisch`

**Headline (NL):**
> Het complete Chiron-platform voor Belgische taxibedrijven

**Subheadline (NL):**
> Real-time ritregistratie naar het Vlaamse Chiron-portaal, dispatch voor uw vloot, automatische Peppol-facturatie en een offline chauffeur-app — alles in één audit-proof systeem.

**Primary CTA:** `Start uw gratis proefperiode` (scroll naar formulier)
**Secondary CTA:** `Bekijk hoe het werkt` (scroll naar Chiron explainer)

**Benefit-bullets onder CTA (4×, met icon):**
- ✓ Elke rit automatisch naar Chiron — geen handwerk
- ✓ Peppol-conforme facturatie via Stripe
- ✓ Werkt offline, synct automatisch
- ✓ Audit log per rit — inspectie-klaar

## 4. Nieuwe / aangepaste feature-secties

Volgorde op `/`:

```text
Hero → TargetAudience → Problem → Solution (HERSCHREVEN, 5 pijlers)
  → ChironAutomation (NIEUW – vervangt deel van ChironExplainer)
  → DispatchSection (NIEUW)
  → DriverAppSection (HERSCHREVEN)
  → BillingPeppolSection (NIEUW)
  → AuditLoggingSection (NIEUW – kleine band)
  → ManagerWorkflow (HERSCHREVEN, Omzet vervangen)
  → WhatHappensWhen → Responsibility → Steps
  → Testimonials → WhyApex (UPDATED) → Pricing → FAQ → Form
```

### 4.1 Solution (5 pillars i.p.v. 3)

| # | Title | Description |
|---|---|---|
| 1 | Real-time Chiron-registratie | Vertrek- en aankomstmeldingen worden binnen seconden naar het Vlaamse portaal verstuurd, met automatische retry en idempotency. |
| 2 | Live dispatch & klantenbeheer | Wijs ritten toe aan chauffeurs, beheer een klantenbestand en zie elke rit live op het dashboard. |
| 3 | Peppol-facturatie via Stripe | Volledige facturatiegegevens (BTW, Peppol-ID) worden bij abonnement verzameld en automatisch gesynct met Stripe. |
| 4 | Offline-first chauffeur app | Ritten starten en stoppen ook zonder netwerk. Zodra online, syncen GPS, tijdstempels en Chiron-meldingen automatisch. |
| 5 | Audit-ready logging | Elke API-call naar Chiron wordt onveranderlijk gelogd. U toont controleurs exact wat er, wanneer, hoe verstuurd is. |

### 4.2 Dispatch sectie (NIEUW)

**Badge:** `Dispatch & operations`
**Title:** Volledig overzicht. Volledige controle.
**Body:** Hybride dispatch-tabel met live panel, slimme chauffeur-suggesties, klantenbestand met facturatie-koppeling, en archiveren van inactieve klanten.
**Bullets:**
- Live status per chauffeur (online/offline/op rit)
- Smart-suggest: koppel automatisch de dichtstbijzijnde chauffeur
- Klanten-CRM met contract-, factuur- en archiefbeheer
- Manager kan ritten aanmaken, drivers kunnen via FAB quick-book
**CTA:** `Bekijk dispatch dashboard` → `/manager`

### 4.3 Driver App sectie (HERSCHREVEN)

**Title:** Eén app voor uw chauffeurs. Alles automatisch.
**Description:** De driver-app combineert online-toggle, persoonlijke ritlijst en de gemeenschappelijke pool. Eén tap start de rit, GPS volgt continu, distance en tijd worden automatisch berekend voor de afsluiting.
**Bullets:**
- Online-toggle voor beschikbaarheid
- Mijn ritten + open pool van toegewezen ritten
- Continue GPS-tracking, automatische afstandsberekening
- Werkt offline — meldingen syncen automatisch
- Inspectie-modus: toont volledige rithistorie + waybill voor controleurs

### 4.4 Billing & Peppol sectie (NIEUW)

**Badge:** `Belgische facturatie`
**Title:** Klaar voor Peppol. Klaar voor uw boekhouder.
**Body:** Bij het kiezen van een abonnement (ook tijdens de gratis proefperiode) verzamelen we verplicht alle facturatiegegevens, inclusief BTW-nummer en Peppol-identifier. Stripe handelt facturen, BTW-validatie en automatische incasso af.
**Bullets:**
- Verplichte facturatiegegevens vóór checkout
- BTW-validatie per land (BE/NL/FR/LU…)
- Peppol-ID (`0208:<KBO>`) automatisch meegestuurd
- Facturen via Stripe, conform Belgische e-invoicing 2026

### 4.5 Audit-logging band (NIEUW, smal)

**Title:** Elke rit. Elke melding. Onveranderlijk gelogd.
**Body:** Voor elke Chiron-call (vertrek én aankomst) bewaren we de exacte payload, response, timestamp en foutcode in `chiron_api_calls`. Bij een controle laat u zien wat er werkelijk verstuurd is — geen "het systeem zegt".
**Visual:** mini timeline met 3 events (Vertrek → Aankomst → Audit-export).

### 4.6 ManagerWorkflow herschreven

Vervang 6 features (Omzetrapportage weg, geen distance):

1. Real-time rittenoverzicht (live status, foutdetectie)
2. Dispatch & klanten-CRM
3. Personeels- en vlootbeheer
4. Audit-export (PDF rittenlijst)
5. Verlooptracking documenten (vergunningen, keuringen)
6. Branded boeken via tenant-branding (`/book/{slug}`)

## 5. Trust & compliance messaging

Vervang generieke trust-bar items met:
- 🇧🇪 Belgisch — Frades BV, Gent
- 🛡️ Chiron real-time — < 5 sec
- 📑 Audit log — onveranderlijk
- 🧾 Peppol-ready — 2026 compliant
- 🔒 GDPR — encryptie at rest & in transit
- ⚡ Offline-first — sync automatisch

## 6. Tone of voice

- Helder, professioneel, feitelijk. Geen "revolutionair", geen "AI-powered", geen emoji-overload.
- Verifieerbare claims: getallen, conformiteit, processen.
- Schrijf alsof de lezer een zaakvoerder is die boetes wil vermijden, niet een marketeer.

## 7. Conversie-optimalisatie (CTA-structuur)

| Positie | CTA | Doel |
|---|---|---|
| Hero | "Start uw gratis proefperiode" | Primair |
| Na Solution | "Bekijk hoe Chiron werkt" | Educatie |
| Na Dispatch | "Bekijk manager dashboard" | Demo |
| Na Pricing | "Start nu" + "Vraag demo aan" | Twee paden |
| Footer-form | "Maak uw account aan" | Conversie |

## 8. Doelgroep-specifieke voordelen

| Voor… | Belangrijkste belofte |
|---|---|
| Zaakvoerder / administratie | Audit-proof Chiron + Peppol-facturatie zonder boekhoudchaos |
| Dispatcher | Live overzicht, smart-suggest, klanten-CRM |
| Chauffeur | Eén-tap rit, werkt offline, geen training |

## 9. Concrete before/after rewrites (NL)

| Locatie | OUD | NIEUW |
|---|---|---|
| `hero.seoHeadline` | "Chiron Taxi Software" | "Het complete Chiron-platform" |
| `hero.seoHeadlineSub` | "voor Belgische Taxibedrijven" | "voor Belgische taxibedrijven" |
| `hero.seoSubtext` | "...automatiseert uw wettelijk verplichte Chiron-registratie volledig..." | "Real-time ritregistratie naar Chiron, live dispatch, Peppol-facturatie en een offline chauffeur-app — alles in één audit-proof systeem." |
| `hero.ctaPrimary` | "Maak uw registratie inspectie-proof" | "Start uw gratis proefperiode" |
| `solution.title` | "Eén platform. Alles geregeld." | "Compliance, dispatch en facturatie in één platform" |
| `solution.pillars[0]` (Realtime) | "Realtime registratie" | "Real-time Chiron — vertrek/aankomst binnen seconden bij de overheid" |
| `solution.pillars[1]` (Offline) | "Offline first" | "Offline-first chauffeur-app — synct automatisch zodra online" |
| `solution.pillars[2]` (Dashboard) | "Volledig dashboard" | "Audit log per rit — toon controleurs exact wat er verstuurd is" |
| (toevoegen) | — | "Live dispatch & klanten-CRM" |
| (toevoegen) | — | "Peppol-facturatie via Stripe" |
| `driverApp.features.oneButton` | "Grote START/STOP knop" | "Online-toggle + ritlijst" |
| `driverApp.description` | "...alleen te tikken..." | "Eén tap start de rit. GPS, afstand en Chiron-meldingen worden automatisch verwerkt." |
| `managerWorkflow.features.revenue` | "Omzetrapportage" | (verwijderen — vervangen door "Branded klantenboeking") |
| `whyApex.features.startPrice` row | (idem) | toevoegen rij: "Belgische facturatie / Peppol" — anderen "Niet ondersteund" / APEX "Native" |

EN/FR equivalenten worden in dezelfde structuur toegevoegd.

## 10. Technische impact

Bestanden die aangepast worden:

- `src/components/onboarding/HeroSection.tsx` — headline/sub/CTA + bullets onder CTA
- `src/components/onboarding/SolutionSection.tsx` — 5 pillars i.p.v. 3 (icon-array uitbreiden: Radio, Wifi, FileCheck, Receipt, LayoutDashboard)
- `src/components/onboarding/DriverAppSection.tsx` — features array + description
- `src/components/onboarding/ManagerWorkflowSection.tsx` — feature-array (revenue → branded boeken; documents → verloopmeldingen)
- `src/components/onboarding/WhyApexSection.tsx` — extra rij Peppol/billing
- `src/components/onboarding/TrustBadgesBar.tsx` — Peppol-badge toevoegen
- **NIEUW** `src/components/onboarding/DispatchSection.tsx`
- **NIEUW** `src/components/onboarding/BillingPeppolSection.tsx`
- **NIEUW** `src/components/onboarding/AuditLogSection.tsx`
- `src/pages/OnboardingPage.tsx` — drie nieuwe secties invoegen op aangegeven posities + SEO meta-description bijwerken (Chiron + dispatch + Peppol)
- `src/i18n/locales/{nl,en,fr}.json` — nieuwe namespaces `dispatch`, `billingPeppol`, `auditLog`; bestaande `hero`, `solution`, `driverApp`, `managerWorkflow`, `whyApex`, `trustBadges` updaten in alle 3 talen
- SEO: `PageSEO` title/description aanpassen naar "Chiron-ready taxiplatform met dispatch en Peppol-facturatie"
- Memory: na implementatie nieuwe memory `mem://style/homepage-positioning` opslaan

Geen DB-, edge-function- of routingwijzigingen.

## 11. Niet doen

- Geen claims over omzet/distance op homepage (memory: minimalist-focus).
- Geen "AI-powered" of generieke buzz.
- Geen Peppol-claim verzwakken — moet expliciet "verplicht bij abonnement" blijven.
- Bestaande pricing-tabel ongemoeid (recent gefixt).
