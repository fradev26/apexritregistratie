
# SEO Optimalisatie Plan - Alle Pagina's

## Huidige Situatie

### Volledig Geoptimaliseerd (bestaand)
| Pagina | Meta Tags | JSON-LD | Canonical | OG Tags |
|--------|-----------|---------|-----------|---------|
| `/chiron-wetgeving` | Ja | FAQPage, Article, Breadcrumb | Ja | Ja |
| `/chiron-koppeling` | Ja | HowTo, Breadcrumb | Ja | Ja |

### Optimalisatie Nodig
| Pagina | Status | Wat Ontbreekt |
|--------|--------|---------------|
| `/` (Homepage) | Basis OG in index.html | Meta tags, SoftwareApplication, Organization, FAQPage, ReviewsSchema |
| `/contact` | Geen | Meta tags, LocalBusiness, BreadcrumbSchema |
| `/status` | Geen | Meta tags, WebPage schema |
| `/privacybeleid` | Geen | Meta tags, WebPage schema, canonical |
| `/algemene-voorwaarden` | Geen | Meta tags, WebPage schema, canonical |
| `/cookiebeleid` | Geen | Meta tags, WebPage schema, canonical |
| `/sla` | Geen | Meta tags, WebPage schema, canonical |
| `/verwerkersovereenkomst` | Geen | Meta tags, WebPage schema, canonical |
| `/forgot-password` | Geen (niet nodig - noindex) | noindex meta tag |

---

## Implementatie Stappen

### Stap 1: Herbruikbare SEO Component Maken
Een `PageSEO` component die standaard SEO-elementen bundelt voor consistentie en minder herhaling.

```text
src/components/seo/
├── JsonLd.tsx          (bestaand - uitbreiden)
├── PageSEO.tsx         (nieuw - herbruikbaar)
└── WebPageSchema.tsx   (nieuw - voor juridische pagina's)
```

**PageSEO component bevat:**
- `<Helmet>` met title, description, canonical URL
- Open Graph meta tags (title, description, type, url, image)
- Twitter Card meta tags
- Robots meta tag (optioneel noindex)

### Stap 2: Homepage (`/`) Optimaliseren

**Meta Tags:**
- Title: "APEX Tracker | Automatische Chiron Ritregistratie voor Taxibedrijven"
- Description: "Automatische ritregistratie en Chiron-compliance voor Vlaamse taxibedrijven. 7 dagen gratis. Geen technische kennis nodig."
- Canonical: https://apextracker.be/

**JSON-LD Schemas:**
1. **OrganizationSchema** - Bedrijfsgegevens APEX Tracker
2. **SoftwareApplicationSchema** - App informatie met prijzen
3. **FAQPageSchema** - FAQ sectie dynamisch laden
4. **ReviewsSchema** - Testimonials uit database

### Stap 3: Contact Pagina Optimaliseren

**Meta Tags:**
- Title: "Contact | APEX Tracker - Neem Contact Op"
- Description: "Neem contact op met APEX Tracker. Vragen over ritregistratie, Chiron-compliance of prijzen? Wij helpen u graag."

**JSON-LD Schemas:**
- BreadcrumbSchema: Home > Contact
- ContactPage / LocalBusiness schema met contactgegevens

### Stap 4: Status Pagina Optimaliseren

**Meta Tags:**
- Title: "Systeemstatus | APEX Tracker Uptime & Performance"
- Description: "Bekijk de actuele systeemstatus van APEX Tracker. Real-time monitoring van uptime, responstijden en service availability."

**JSON-LD:**
- BreadcrumbSchema: Home > Status
- WebPage schema

### Stap 5: Juridische Pagina's Optimaliseren

Voor elke juridische pagina (Privacy, Terms, Cookies, SLA, DPA):

**Consistente structuur:**
```text
<PageSEO
  title="[Pagina Titel] | APEX Tracker"
  description="[Beschrijving]"
  canonical="https://apextracker.be/[path]"
  type="article"
/>
<BreadcrumbSchema items={[Home, Pagina]} />
```

| Pagina | Title | Description |
|--------|-------|-------------|
| Privacybeleid | "Privacybeleid | APEX Tracker - GDPR Compliant" | "Hoe APEX Tracker omgaat met persoonsgegevens. AVG/GDPR-compliant verwerking van ritgegevens en chauffeurdata." |
| Algemene Voorwaarden | "Algemene Voorwaarden | APEX Tracker" | "Lees de algemene voorwaarden van APEX Tracker. Abonnementen, betalingen en verantwoordelijkheden." |
| Cookiebeleid | "Cookiebeleid | APEX Tracker" | "Informatie over cookies op APEX Tracker. Welke cookies gebruiken wij en hoe kunt u deze beheren." |
| SLA | "Service Level Agreement | APEX Tracker - 99.5% Uptime" | "De SLA van APEX Tracker. 99.5% uptime garantie, responstijden support en compensatieregeling." |
| Verwerkersovereenkomst | "Verwerkersovereenkomst (DPA) | APEX Tracker" | "Data Processing Agreement conform AVG artikel 28. Verwerking van persoonsgegevens door APEX Tracker." |

### Stap 6: Hreflang Tags Toevoegen (Meertalig)

Aangezien de site NL/FR/EN ondersteunt, hreflang tags toevoegen aan alle publieke pagina's:

```html
<link rel="alternate" hreflang="nl" href="https://apextracker.be/page" />
<link rel="alternate" hreflang="fr" href="https://apextracker.be/page?lang=fr" />
<link rel="alternate" hreflang="en" href="https://apextracker.be/page?lang=en" />
<link rel="alternate" hreflang="x-default" href="https://apextracker.be/page" />
```

### Stap 7: Noindex voor Interne Pagina's

Pagina's die NIET geïndexeerd moeten worden:
- `/forgot-password` - noindex, nofollow
- `/reset-password` - noindex, nofollow
- `/driver`, `/manager`, `/admin` - noindex, nofollow (dashboard routes)

### Stap 8: Sitemap Updaten

De `sitemap.xml` is al goed, maar lastmod datums moeten dynamisch of actueel zijn.

---

## Technische Details

### Nieuw: PageSEO Component

```tsx
interface PageSEOProps {
  title: string;
  description: string;
  canonical: string;
  type?: 'website' | 'article';
  image?: string;
  noindex?: boolean;
  hreflangs?: { lang: string; url: string }[];
}

// Rendert <Helmet> met alle meta tags
```

### Uitbreiding JsonLd.tsx

Toevoegen:
- **WebPageSchema** - Voor informatieve pagina's
- **LocalBusinessSchema** - Voor contact pagina (optioneel)

### Bestanden die Gewijzigd Worden

| Bestand | Wijziging |
|---------|-----------|
| `src/components/seo/PageSEO.tsx` | NIEUW - Herbruikbare SEO component |
| `src/components/seo/JsonLd.tsx` | Toevoegen WebPageSchema |
| `src/pages/OnboardingPage.tsx` | Toevoegen volledige SEO |
| `src/pages/ContactPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/StatusPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/PrivacyPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/TermsPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/CookiePolicyPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/SlaPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/DpaPage.tsx` | Toevoegen PageSEO + BreadcrumbSchema |
| `src/pages/ForgotPasswordPage.tsx` | Toevoegen noindex meta |
| `src/pages/ResetPasswordPage.tsx` | Toevoegen noindex meta |

---

## Verwachte SEO Resultaten

Na implementatie:

| Element | Voor | Na |
|---------|------|-----|
| Pagina's met meta tags | 2 | 11 |
| Pagina's met JSON-LD | 2 | 11 |
| Pagina's met canonical | 2 | 11 |
| Pagina's met Open Graph | 2 | 11 |
| Hreflang ondersteuning | 0 | 11 |
| Rich snippets potentieel | FAQ, HowTo | + Reviews, SoftwareApp, Organization |

---

## Samenvatting

Dit plan implementeert:
1. Een herbruikbare `PageSEO` component voor consistentie
2. Volledige SEO voor de homepage met Organization, SoftwareApplication, FAQ en Reviews schemas
3. Meta tags en JSON-LD voor alle publieke pagina's
4. Hreflang tags voor meertalige ondersteuning
5. Noindex voor interne/auth pagina's
6. Breadcrumb schemas voor betere navigatie in zoekresultaten
