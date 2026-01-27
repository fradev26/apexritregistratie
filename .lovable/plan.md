

# Plan: APEX Tracker Landing Page Vertrouwensoptimalisatie

## Samenvatting

Dit plan pakt de 5 kritieke vertrouwensproblemen aan die zijn geidentificeerd: (1) gebrek aan autoriteit/legitimatie, (2) holle marketingclaims, (3) ontbrekende sociale bewijslast, (4) geen zichtbare afzender, en (5) te marketing-gedreven positionering. Het resultaat is een landingspagina die vertrouwen uitstraalt als compliance-partner in plaats van generieke SaaS-tool.

---

## Fase 1: Bedrijfsidentiteit & Autoriteit Toevoegen

### 1.1 Nieuwe "Over Ons" Sectie Creeren

**Wat:** Een prominente sectie direct na de hero met:
- Bedrijfsnaam, adres, KBO-nummer, BTW-nummer
- Korte beschrijving van het team/oprichters
- "Gevestigd in Belgie" met Belgische vlag icoon

**Waarom:** Geeft direct antwoord op "wie zit hierachter?" - cruciaal voor een compliance-product.

**Componenten:**
- Nieuw bestand: `src/components/onboarding/CompanyInfoSection.tsx`
- Nieuwe i18n keys in alle locale bestanden

### 1.2 Footer Uitbreiden met Bedrijfsgegevens

**Wat:** Footer aanpassen met:
- Volledig bedrijfsadres
- KBO/BTW-nummers
- "Belgisch bedrijf" badge

---

## Fase 2: Sociale Bewijslast & Realtime Statistieken

### 2.1 Live Statistieken Counter Component

**Wat:** Vervang de huidige statische "100%" en "0" metrics door dynamische, echte cijfers:

```
+-------------------+-------------------+-------------------+
|   19.500+         |   20+             |   4               |
|   Ritten          |   Voertuigen      |   Bedrijven       |
|   geregistreerd   |   actief          |   vertrouwen ons  |
+-------------------+-------------------+-------------------+
```

**Technisch:**
- Nieuwe Edge Function: `get-public-stats` (anoniem toegankelijk, gecached)
- Hook: `usePublicStats.ts` met React Query
- Component update: `SocialProofSection.tsx`

**Waarom:** Echte cijfers zijn 10x overtuigender dan marketing-claims.

### 2.2 Testimonials Sectie (Placeholder-ready)

**Wat:** Nieuwe sectie met ruimte voor klantquotes, voorlopig met:
- 2-3 geanonimiseerde testimonials ("Taxibedrijf in Antwerpen")
- Quote-stijl met avatar placeholder
- Later uit te breiden met echte klantlogo's

**Componenten:**
- Nieuw: `src/components/onboarding/TestimonialsSection.tsx`

---

## Fase 3: Chiron & Compliance Authoriteit

### 3.1 "Hoe Werkt de Chiron-Integratie" Explainer

**Wat:** Technische maar toegankelijke uitleg:
- Diagram: App -> APEX API -> Chiron API -> Vlaamse Overheid
- Uitleg van vertrek/aankomst berichten
- Offline-sync flow visualisatie
- Foutafhandeling ("Wat als er iets misgaat?")

**Component:** Nieuw `ChironExplainerSection.tsx`

### 3.2 Compliance Garantie Banner

**Wat:** Prominente banner met:
- "Aansprakelijkheid & Garantie" uitleg
- Link naar SLA (99,5% uptime)
- Link naar DPA (GDPR)
- Encryptie details (AES-256, TLS 1.3)

**Waarom:** Beantwoordt de vraag "wat als dit fout gaat bij een controle?"

---

## Fase 4: Claims Onderbouwen

### 4.1 "100% Compliant" Claim Herformuleren

**Huidige tekst:**
> "100% Chiron API compliant"

**Nieuwe tekst:**
> "Elke rit automatisch geregistreerd bij Chiron conform Vlaams Decreet individueel bezoldigd personenvervoer"

### 4.2 Specifieke Features Met Context

| Huidige claim | Nieuwe onderbouwde versie |
|---------------|---------------------------|
| "Error-free" | "Automatische validatie van ritgegevens voor verzending" |
| "No stress" | "Eenvoudige setup in 3 stappen, wij begeleiden u" |
| "100% compliant" | "Gecertificeerde Chiron API-integratie" |

### 4.3 FAQ Uitbreiden met Edge Cases

Nieuwe vragen toevoegen:
- "Wat gebeurt er als de Chiron-API onbereikbaar is?"
- "Wie is aansprakelijk bij een registratiefout?"
- "Wat als een chauffeur offline een rit registreert?"
- "Hoe lang worden mijn gegevens bewaard?"

---

## Fase 5: Pagina-Structuur Herorganiseren

### 5.1 Nieuwe Sectie-Volgorde

```
1. Hero (korter, focus op value prop)
2. Bedrijfsinfo + Trust Badges (nieuw)
3. Live Statistieken (herzien)
4. Probleem Sectie (behouden)
5. Oplossing + Chiron Uitleg (uitgebreid)
6. Testimonials (nieuw)
7. Hoe Het Werkt (behouden)
8. Pricing (behouden)
9. FAQ (uitgebreid)
10. Registratie Formulier
11. Footer (uitgebreid)
```

### 5.2 Hero Simplificeren

- Verwijder prijsvermelding uit hero (cognitieve overload)
- Behoud 1 primaire CTA
- Voeg bedrijfsidentificatie toe

---

## Fase 6: Visuele Autoriteit

### 6.1 Trust Badges Bar

Nieuwe horizontale bar met:
- Belgische vlag + "Belgisch bedrijf"
- GDPR badge
- SSL/Encryptie badge
- "99,5% Uptime SLA" badge
- Chiron API badge (indien officieel)

### 6.2 Documentatie Links Prominenter

Links naar juridische pagina's (SLA, DPA, Privacy) prominenter in:
- Hero sectie (klein)
- Footer (al aanwezig)
- FAQ antwoorden

---

## Technische Implementatie Details

### Nieuwe Bestanden

1. `src/components/onboarding/CompanyInfoSection.tsx`
2. `src/components/onboarding/TestimonialsSection.tsx`
3. `src/components/onboarding/ChironExplainerSection.tsx`
4. `src/components/onboarding/TrustBadgesBar.tsx`
5. `src/hooks/usePublicStats.ts`
6. `supabase/functions/get-public-stats/index.ts`

### Bestaande Bestanden Aanpassen

1. `src/pages/OnboardingPage.tsx` - sectievolgorde
2. `src/components/onboarding/HeroSection.tsx` - simplificeren
3. `src/components/onboarding/SocialProofSection.tsx` - live stats
4. `src/components/onboarding/Footer.tsx` - bedrijfsinfo
5. `src/components/onboarding/FAQSection.tsx` - meer vragen
6. `src/i18n/locales/nl.json` - nieuwe teksten
7. `src/i18n/locales/en.json` - nieuwe teksten
8. `src/i18n/locales/fr.json` - nieuwe teksten

### Edge Function: get-public-stats

```typescript
// Retourneert publiek zichtbare, gecachede statistieken
{
  "total_rides": 19552,
  "active_vehicles": 21,
  "active_companies": 4,
  "last_updated": "2025-01-27T12:00:00Z"
}
```

---

## Prioriteitsvolgorde

| Prioriteit | Item | Impact | Effort |
|------------|------|--------|--------|
| 1 | Live statistieken | Hoog | Laag |
| 2 | Bedrijfsinfo sectie | Hoog | Laag |
| 3 | FAQ uitbreiden | Hoog | Laag |
| 4 | Trust badges bar | Gemiddeld | Laag |
| 5 | Claims herformuleren | Hoog | Laag |
| 6 | Chiron explainer | Gemiddeld | Gemiddeld |
| 7 | Testimonials sectie | Gemiddeld | Laag |
| 8 | Hero simplificeren | Laag | Laag |

---

## Resultaat

Na implementatie zal de landingspagina:
- Direct vertrouwen wekken door echte bedrijfsgegevens
- Sociale bewijslast tonen met live cijfers
- Compliance-autoriteit uitstralen door technische transparantie
- Vragen beantwoorden voordat ze gesteld worden
- Positioneren als compliance-partner, niet als generieke SaaS

