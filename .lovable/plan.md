

# Plan: SEO Herstructurering — Nieuwe Landingspagina's & Content Clusters

## Huidige Situatie

Er bestaan 9 SEO-pagina's, allemaal met "Chiron" prefix (compliance-gericht). Er missen **commerciële money-keyword pagina's** die koopintentie targeten (taxi software, rittenregistratie, fleet management).

## Wat er moet gebeuren

### Fase 1: Money Keywords — Nieuwe Landingspagina's (PRIORITEIT)

4 nieuwe pagina's met dezelfde structuur als bestaande SEO-pagina's (Navbar, Footer, PageSEO, JsonLd, FAQ):

| Route | Target Keyword | Doel |
|-------|---------------|------|
| `/taxi-software` | taxi software België | Hoofdproductpagina, koopintentie |
| `/rittenregistratie` | rittenregistratie app | Product-focus op automatische registratie |
| `/fleet-management` | fleet management / fleet tracking | Wagenpark & vlootbeheer focus |
| `/voertuigbeheer` | voertuigbeheer / wagenpark beheer | Voertuig-specifieke features |

Elke pagina bevat:
- Hero met H1 op target keyword
- Probleemstelling + oplossing
- Feature highlights (relevant voor die keyword)
- Social proof / testimonials
- FAQ sectie (met FAQPageSchema)
- CTA naar registratie
- Interne links naar gerelateerde pagina's (cluster linking)

### Fase 2: Feature Pages

4 feature-specifieke pagina's:

| Route | Target Keyword |
|-------|---------------|
| `/dashboard` | dashboard / rittenoverzicht |
| `/gps-tracking` | gps tracking / realtime ritten |
| `/api-integratie` | api integratie / automatische synchronisatie |
| `/rittenplanning` | rittenplanning / rittenbeheer |

Kortere pagina's die één feature uitlichten met screenshots/visuals, use cases, en links naar de money-keyword pagina's.

### Fase 3: Sectorpagina

| Route | Target Keyword |
|-------|---------------|
| `/taxibedrijven` | taxibedrijf software / taxi administratie |

"Software voor taxibedrijven" — ICP-gerichte pagina met sector-specifieke pijnpunten, case study elementen, en compliance-voordelen.

### Fase 4: Nieuwe Blogartikelen

3 nieuwe artikelen voor long-tail keywords:

| Slug | Onderwerp |
|------|-----------|
| `/blog/rittenregistratie-verplicht-belgie` | "Hoe rittenregistratie verplicht is in België" |
| `/blog/exploitatievergunning-uitleg` | "Wat is een exploitatievergunning?" |
| `/blog/taxi-boetes-belgie` | "Hoe boetes vermijden als taxibedrijf" (verschilt van bestaande, bredere focus) |

### Infrastructuur-updates

1. **SubdomainRouter.tsx** — Alle nieuwe routes toevoegen
2. **sitemap.xml** — Alle nieuwe URL's met juiste prioriteiten
3. **Interne linking** — Bestaande pagina's linken naar nieuwe pagina's en vice versa
4. **i18n** — Nederlandse content als basis, translation keys voor FR/EN

## Technische Aanpak

- Elke pagina volgt het bestaande patroon: `PageSEO` + `BreadcrumbSchema` + `FAQPageSchema` + `Navbar/Footer`
- Herbruikbare componenten voor terugkerende secties (feature cards, CTA blocks)
- Alle content in het Nederlands (primaire taal), met i18n keys voor toekomstige vertalingen

## Volgorde van Implementatie

Gezien de omvang (9+ nieuwe pagina's) stel ik voor om dit in batches te doen:

**Batch 1** (dit bericht): `/taxi-software` + `/rittenregistratie` — de twee hoogste prioriteit money keywords
**Batch 2**: `/fleet-management` + `/voertuigbeheer`
**Batch 3**: Feature pages (`/dashboard`, `/gps-tracking`, `/api-integratie`, `/rittenplanning`)
**Batch 4**: `/taxibedrijven` sectorpagina + nieuwe blogartikelen
**Batch 5**: Sitemap, interne linking audit, robots.txt update

Zal ik starten met Batch 1?

