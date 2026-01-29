

# Plan: Uitgebreide SEO & Content Optimalisatie APEX Tracker

## Overzicht

Dit plan beschrijft de implementatie van een complete SEO-optimalisatie voor APEX Tracker, gericht op de Belgische taximarkt en Chiron ritregistratie. Het omvat een blog/kennisbank, verbeterde interne linkstructuur, long-tail keyword optimalisatie, uitgebreide FAQ's en backlink-strategieen.

---

## 1. Blog / Kennisbank Sectie

### Architectuur

```text
src/
  pages/
    blog/
      BlogIndexPage.tsx          # Overzichtspagina met alle artikelen
      BlogArticlePage.tsx        # Template voor individuele artikelen
      articles/
        chiron-wetgeving-2024.tsx
        automatische-ritregistratie-voordelen.tsx
        chiron-boetes-vermijden.tsx
        fleet-management-tips.tsx
        chiron-api-integratie-gids.tsx
        taxi-compliance-vlaanderen.tsx
        veelgemaakte-chiron-fouten.tsx
        ritregistratie-best-practices.tsx
        chiron-controle-voorbereiden.tsx
        digitalisering-taxibedrijf.tsx
```

### 10 Blogartikelen

| # | Titel | Focus Keyword | Woorden |
|---|-------|---------------|---------|
| 1 | "Chiron Wetgeving 2024: Alles Wat U Moet Weten" | chiron wetgeving belgie | 800+ |
| 2 | "7 Voordelen van Automatische Ritregistratie voor Taxibedrijven" | automatische chiron registratie taxi | 700+ |
| 3 | "Chiron Boetes Vermijden: Complete Gids voor Taxibedrijven" | chiron boetes taxi | 750+ |
| 4 | "Fleet Management Tips voor Belgische Taxibedrijven" | fleet manager taxi belgie | 600+ |
| 5 | "Chiron API Integratie: Technische Gids voor Developers" | chiron api koppeling | 900+ |
| 6 | "Taxi Compliance Vlaanderen: Stapsgewijze Checklist" | taxibedrijf compliance vlaanderen | 700+ |
| 7 | "10 Veelgemaakte Fouten bij Chiron Registratie" | chiron registratie fouten | 650+ |
| 8 | "Ritregistratie Best Practices voor Chauffeurs" | ritregistratie taxi best practices | 600+ |
| 9 | "Hoe Bereidt U Zich Voor op een Chiron Controle?" | chiron controle voorbereiden taxi | 700+ |
| 10 | "Digitalisering van Uw Taxibedrijf: Van Papier naar Software" | taxi software digitalisering | 650+ |

### Artikel Template Structuur

Elk artikel bevat:
- PageSEO component met geoptimaliseerde meta tags
- BreadcrumbSchema en ArticleSchema JSON-LD
- H1 (titel) - H2 (secties) - H3 (subsecties) structuur
- Interne links naar productpagina's (/chiron-taxi-software, /chiron-ritregistratie)
- CTA-blokken naar registratie/contact
- Gerelateerde artikelen sectie
- Auteur/datum informatie

---

## 2. Interne Linkstructuur

### Huidige Situatie
- 10 Chiron-gerelateerde pagina's met beperkte onderlinge linking
- FAQ op homepage zonder links naar diepere content
- Footer bevat basislinks maar mist blog/kennisbank

### Verbeteringen

**A. Cross-linking Matrix**

| Van Pagina | Naar Pagina(s) |
|------------|----------------|
| Homepage | /chiron-taxi-software, /chiron-ritregistratie, /blog |
| /chiron-taxi-software | /chiron-ritregistratie, /chiron-koppeling, /chiron-boetes-taxi |
| /chiron-ritregistratie | /chiron-taxi-software, /chiron-controle-wat-te-doen |
| /chiron-wetgeving | /chiron-boetes-taxi, /chiron-taxi-software |
| /chiron-boetes-taxi | /chiron-ready-taxi, /chiron-taxi-software |
| Blog artikelen | Relevante productpagina's + gerelateerde artikelen |

**B. Navbar Update**
- Toevoegen: "Kennisbank" dropdown met blog categorien
- Chiron dropdown uitbreiden met /chiron-digitaal-vs-fysiek

**C. Footer Update**
- Nieuwe sectie: "Kennisbank" met links naar top 5 artikelen
- Georganiseerde linkstructuur per categorie

**D. Contextual Links**
- In-content links met beschrijvende anchor teksten
- "Lees meer over..." blokken aan einde van elke sectie

---

## 3. Long-tail Keyword Optimalisatie

### Primaire Keywords per Pagina

| Pagina | Primary Keyword | Secondary Keywords |
|--------|-----------------|-------------------|
| Homepage | chiron taxi software belgie | automatische ritregistratie, chiron compliant |
| /chiron-taxi-software | chiron ritregistratie software belgie | taxi software vlaanderen, chiron app |
| /chiron-ritregistratie | automatische chiron registratie taxi | ritregistratie verplicht, chiron api |
| /chiron-boetes-taxi | chiron boetes taxi belgie | taxi boetes vermijden, chiron sancties |
| /chiron-ready-taxi | taxibedrijf compliance vlaanderen | chiron ready checklist |
| /blog | chiron kennisbank taxi | taxi tips belgie |

### Implementatie

**A. Title Tags Optimalisatie**
```text
Huidige: "Chiron Taxi Software | APEX Tracker"
Nieuw: "Chiron Ritregistratie Software Belgie | Automatische Taxi Compliance - APEX Tracker"
```

**B. H2/H3 Headers**
- Natuurlijke integratie van long-tail keywords
- Vraag-gebaseerde headers voor featured snippets

**C. Alt-teksten**
- Screenshots: "APEX Tracker dashboard chiron ritregistratie overzicht"
- Logo's: "APEX Tracker automatische chiron software logo"

**D. Anchor Teksten**
- Vermijd generieke "klik hier" of "lees meer"
- Gebruik: "Bekijk onze Chiron ritregistratie software" of "Leer meer over Chiron wetgeving"

---

## 4. SEO-geoptimaliseerde FAQ

### Nieuwe Vragen voor Homepage FAQ

| Vraag | Doel |
|-------|------|
| "Is Chiron verplicht voor alle taxibedrijven in Belgie?" | Featured snippet, juridische zoekopdrachten |
| "Hoe werkt automatische ritregistratie met APEX Tracker?" | Productgerichte zoekopdrachten |
| "Wat zijn de risico's bij foutieve Chiron registratie?" | Risico-bewuste zoekopdrachten |
| "Kan ik APEX Tracker gratis uitproberen?" | Conversie-gerichte zoekopdrachten |
| "Werkt APEX Tracker ook offline?" | Technische zoekopdrachten |
| "Hoeveel kost Chiron software per maand?" | Prijs-vergelijkende zoekopdrachten |

### Pagina-specifieke FAQ's

**A. /chiron-taxi-software (uitbreiden)**
- "Welke taxibedrijven moeten Chiron software gebruiken?"
- "Wat is het verschil tussen handmatige en automatische Chiron registratie?"
- "Hoe lang duurt de installatie van Chiron software?"

**B. /chiron-ritregistratie (uitbreiden)**
- "Welke gegevens moet ik bij elke rit registreren?"
- "Hoelang worden mijn ritgegevens bewaard?"
- "Wat als de Chiron API niet bereikbaar is?"

**C. Blog Artikel FAQ's**
- Elke blog krijgt 3-5 specifieke FAQ's met FAQPageSchema

### Structured Data Implementatie
- FAQPageSchema op alle pagina's met FAQ's
- HowToSchema voor stap-voor-stap gidsen
- ArticleSchema voor blogartikelen

---

## 5. Backlinkmogelijkheden & Strategie

### A. Overheids- en Branchepartners

| Bron | Aanpak |
|------|--------|
| MOW Vlaanderen (Chiron portaal) | Vermeld worden als gecertificeerde software partner |
| UNIZO/Voka | Gastbijdrage over taxi-digitalisering |
| Febet (taxifederatie) | Partnership/sponsoring, case study |
| Lokale taxibonden | Lokale partnerships, gezamenlijke content |

### B. Content voor Linkbuilding

| Type | Titel | Linkwaarde |
|------|-------|------------|
| Gratis Tool | "Chiron Compliance Checker" (interactieve checklist) | Hoog |
| Onderzoek | "Taxi Digitaliseringsrapport Vlaanderen 2024" | Zeer hoog |
| Infographic | "Chiron Ritregistratie Visueel Uitgelegd" | Matig |
| Video Tutorial | "5 Minuten Setup: Van Nul naar Chiron Compliant" | Matig |
| Case Study | "Hoe [Taxibedrijf X] 40% Tijd Bespaarde met APEX Tracker" | Hoog |

### C. Persberichten & Nieuws

- Lokale nieuwssites (Nieuwsblad, HLN regio's)
- Vakbladen (Transport & Logistiek, Fleet Management)
- Tech nieuws (Startups.be, DataNews)

### D. Call-to-Actions in Content

Elk blogartikel bevat:
```text
[CTA Box]
Klaar om te starten met automatische Chiron registratie?
[Button: Start 7 dagen gratis] [Button: Plan een demo]
```

---

## 6. Content Diepte

### Gedetailleerde Gidsen

| Gids | Pagina | Inhoud |
|------|--------|--------|
| "Complete Chiron Setup Gids" | /chiron-taxi-software | Stap-voor-stap met screenshots |
| "Chauffeur Handleiding" | PDF download | Visuele instructies voor app gebruik |
| "Manager Dashboard Gids" | /manager-handleiding (nieuw) | Video + screenshots |

### Screenshots en Visuele Content

**A. Benodigde Screenshots**
- Driver App: Start rit, Stop rit, Offline modus
- Manager Dashboard: Overzicht, Ritten lijst, Chauffeurs
- API Connectie: Credentials invoer, Status check

**B. Infographics**
- Chiron registratie flow diagram
- Boetes overzicht (visueel)
- Vergelijking handmatig vs. automatisch

### Video Content (aanbeveling voor externe hosting)

| Video | Lengte | Platform |
|-------|--------|----------|
| "APEX Tracker in 60 seconden" | 1 min | YouTube/Vimeo embed |
| "Chiron Setup Tutorial" | 5 min | YouTube/Vimeo embed |
| "Chauffeur App Demo" | 3 min | YouTube/Vimeo embed |

---

## Technische Implementatie

### Nieuwe Bestanden

| Bestand | Type | Beschrijving |
|---------|------|--------------|
| `src/pages/blog/BlogIndexPage.tsx` | Nieuw | Blog overzichtspagina |
| `src/pages/blog/BlogArticlePage.tsx` | Nieuw | Artikel template component |
| `src/pages/blog/articles/*.tsx` | Nieuw | 10 individuele artikelen |
| `src/components/blog/ArticleCard.tsx` | Nieuw | Preview card voor blog index |
| `src/components/blog/RelatedArticles.tsx` | Nieuw | Gerelateerde artikelen sectie |
| `src/components/blog/ArticleCTA.tsx` | Nieuw | CTA blok voor artikelen |
| `src/components/blog/TableOfContents.tsx` | Nieuw | Inhoudsopgave component |

### Bestaande Bestanden te Wijzigen

| Bestand | Wijziging |
|---------|-----------|
| `src/components/SubdomainRouter.tsx` | Blog routes toevoegen |
| `src/components/onboarding/Navbar.tsx` | Kennisbank dropdown |
| `src/components/onboarding/Footer.tsx` | Blog links sectie |
| `src/components/onboarding/FAQSection.tsx` | Nieuwe FAQ items |
| `src/i18n/locales/nl.json` | Alle nieuwe vertalingen (~500+ sleutels) |
| `src/i18n/locales/en.json` | Engelse vertalingen |
| `src/i18n/locales/fr.json` | Franse vertalingen |
| `public/sitemap.xml` | 15+ nieuwe URL's |

### Route Structuur

```text
/blog                           → BlogIndexPage
/blog/chiron-wetgeving-2024     → Artikel 1
/blog/automatische-ritregistratie → Artikel 2
/blog/chiron-boetes-vermijden   → Artikel 3
...etc
```

---

## SEO Schema Updates

### Nieuwe Schema Types

```typescript
// ArticleSchema voor blog posts
interface ArticleSchemaProps {
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  author: { name: string; url?: string };
  publisher: { name: string; logo: string };
  image?: string;
  url: string;
  wordCount: number;
  keywords: string[];
}

// BlogPostingSchema (variant van ArticleSchema)
// BreadcrumbSchema (al aanwezig)
// FAQPageSchema (al aanwezig, uitbreiden)
```

---

## Sitemap Updates

Toevoegen aan `public/sitemap.xml`:

```xml
<!-- Blog Index -->
<url>
  <loc>https://apextracker.be/blog</loc>
  <lastmod>2025-01-29</lastmod>
  <changefreq>weekly</changefreq>
  <priority>0.8</priority>
</url>

<!-- Blog Articles (10x) -->
<url>
  <loc>https://apextracker.be/blog/chiron-wetgeving-2024</loc>
  <lastmod>2025-01-29</lastmod>
  <changefreq>monthly</changefreq>
  <priority>0.7</priority>
</url>
<!-- ... meer artikelen ... -->
```

---

## Implementatie Volgorde

1. **Fase 1: Blog Infrastructure**
   - BlogIndexPage en ArticlePage templates
   - Routing setup
   - Shared components (ArticleCard, CTA, TableOfContents)

2. **Fase 2: Content Creatie**
   - 10 blogartikelen met volledige SEO
   - Vertalingen (NL, EN, FR)
   - Screenshots en visuals

3. **Fase 3: Interne Linking**
   - Navbar update met Kennisbank
   - Footer update
   - Cross-links in bestaande pagina's
   - Contextual links in blog content

4. **Fase 4: FAQ Uitbreiding**
   - Homepage FAQ uitbreiden
   - Pagina-specifieke FAQ's
   - Blog FAQ's met schema

5. **Fase 5: Long-tail Optimalisatie**
   - Title/meta updates
   - H2/H3 optimalisatie
   - Alt-teksten
   - Anchor teksten

---

## Geschatte Omvang

| Onderdeel | Bestanden | Regels Code |
|-----------|-----------|-------------|
| Blog Infrastructure | 5 | ~800 |
| 10 Artikelen | 10 | ~4000 |
| Navigation Updates | 2 | ~100 |
| FAQ Updates | 1 | ~200 |
| Vertalingen (NL/EN/FR) | 3 | ~1500 |
| Sitemap | 1 | ~50 |
| **Totaal** | **~22** | **~6650** |

