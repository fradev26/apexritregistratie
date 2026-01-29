
# Plan: SEO-Strategie voor Belgische Taxi-Chauffeurs

## Doel
Zorgen dat Belgische chauffeurs die zoeken naar "Chiron koppeling", "Chiron taxi app", of concurrerende producten direct bij APEX Tracker terechtkomen via organische zoekresultaten.

---

## Huidige Status

### Wat al werkt
| Element | Status |
|---------|--------|
| SEO-pagina /chiron-wetgeving | Gericht op "Chiron wetgeving", "Chiron taxi verplicht" |
| JSON-LD Structured Data | FAQPage, Article, Reviews, Breadcrumbs |
| Basic meta tags | Beschrijving, Open Graph in index.html |
| Vergelijkingssectie | WhyApexSection met "andere systemen" vergelijking |

### Wat ontbreekt
| Element | Impact |
|---------|--------|
| sitemap.xml | Zoekmachines kunnen niet alle pagina's vinden |
| robots.txt sitemap-link | Google vindt de sitemap niet |
| Open Graph afbeeldingen | Slechte social previews bij delen |
| Keyword-gerichte landing pages | Geen targeting voor concurrenten/alternatieven |
| Canonical URL naar apextracker.be | Links wijzen nog naar lovable.app domein |

---

## Voorgestelde Oplossingen

### 1. Sitemap.xml Toevoegen
Een dynamische sitemap voor alle belangrijke pagina's:
- Homepage (/)
- Chiron Wetgeving (/chiron-wetgeving)
- Contact (/contact)
- Status (/status)
- Juridische pagina's

### 2. Robots.txt Optimaliseren
Sitemap-link toevoegen zodat crawlers deze automatisch vinden.

### 3. Nieuwe SEO Landing Pages
Dedicated pagina's voor specifieke zoekintent:

| Pagina | Target Keywords |
|--------|-----------------|
| /chiron-koppeling | "chiron koppelen", "chiron api", "chiron verbinding taxi" |
| /taxi-software-vergelijken | "taxi software vlaanderen", "ritregistratie app", "alternatief [concurrent]" |

### 4. Canonical URLs Corrigeren
Update alle baseUrl referenties van `apexritregistratie.lovable.app` naar `apextracker.be`.

### 5. Open Graph Afbeelding
Meta tags met og:image voor betere social media previews.

---

## Technische Implementatie

### Bestanden te Maken

```text
public/sitemap.xml         - Statische sitemap met alle pagina's
src/pages/ChironKoppelingPage.tsx - Landing page voor "chiron koppeling" zoekopdrachten
```

### Bestanden te Wijzigen

```text
public/robots.txt          - Sitemap-link toevoegen
index.html                 - og:image meta tag toevoegen
src/pages/ChironWetgevingPage.tsx - baseUrl naar apextracker.be
src/components/SubdomainRouter.tsx - Route voor nieuwe pagina toevoegen
```

---

## Content Strategie voor Nieuwe Landing Page

### /chiron-koppeling Pagina
Gericht op chauffeurs en bedrijven die actief zoeken naar een Chiron-koppeling:

**H1:** "Chiron Koppeling in 5 Minuten"

**Inhoud:**
- Stap-voor-stap uitleg hoe de koppeling werkt
- Waarom handmatige koppeling problematisch is
- Hoe APEX Tracker de koppeling automatiseert
- CTA naar registratieformulier

**Target Keywords:**
- chiron koppelen
- chiron api taxi
- chiron ritregistratie app
- chiron verbinding maken
- chiron software taxi

---

## Verwachte Impact

| Verbetering | Effect |
|-------------|--------|
| sitemap.xml | Snellere indexering door Google |
| Nieuwe landing pages | Hogere ranking voor specifieke zoektermen |
| Canonical URLs | Voorkomt duplicate content issues |
| og:image | Betere CTR vanuit social media |

---

## Opmerking over "Redirect"

Een technische redirect van concurrent-websites naar APEX Tracker is niet mogelijk - je kunt bezoekers van andere websites niet omleiden. Wat wel mogelijk is:
- **SEO-optimalisatie** zodat APEX Tracker hoger rankt dan concurrenten
- **Google Ads** voor concurrerende zoektermen (betaald)
- **Content marketing** met vergelijkingsartikelen
