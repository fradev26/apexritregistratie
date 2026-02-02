
# Plan: Volledige Rework Bronnen-pagina's - Layout & Content

## Analyse Huidige Situatie

### Problemen Geïdentificeerd

| Probleem | Impact |
|----------|--------|
| **Inconsistente layout** | Elke artikelpagina ziet er identiek uit qua structuur, maar de visuele hiërarchie is niet geoptimaliseerd |
| **Wall of text** | Lange tekstblokken zonder visuele onderbreking vermoeit lezers |
| **Zwakke visuele elementen** | Geen afbeeldingen, iconen, of infographics - alleen tekst |
| **CTA's te pusherig** | Meerdere CTA-blokken per artikel onderbreken de leeservaring |
| **Geen scanbare structuur** | Ondanks Table of Contents, is de content moeilijk snel te scannen |
| **Breadcrumb toont "Kennisbank"** | Moet "Bronnen" zijn |
| **Meta title toont "Kennisbank"** | SEO-impact door inconsistente naming |

---

## Oplossingsrichting: Modern "Resource Guide" Layout

### Design Principes

1. **Scanbaar eerst**: Key takeaways, bullet points, summary boxes prominent
2. **Visuele hiërarchie**: Duidelijke H2/H3 met iconen, gekleurde sectiemarkers
3. **Ademruimte**: Meer whitespace, kortere paragrafen
4. **Interactieve elementen**: Uitklapbare secties voor details
5. **Één CTA**: Subtiel aan het einde, niet verstorend
6. **Consistente structuur**: Elke pagina volgt dezelfde template

---

## Deel 1: ArticleLayout Redesign

### Nieuwe Structuur

```text
┌─────────────────────────────────────────────────────────────┐
│                         NAVBAR                              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Home / Bronnen / [Artikel Titel]                          │
│                                                             │
│  ← Terug naar Bronnen                                      │
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐
│  │ [Badge]                                 15 jan 2024     │
│  │                                                         │
│  │ ██  Artikel Titel (H1)                                 │
│  │                                                         │
│  │ Korte beschrijving in één zin                          │
│  │                                                         │
│  │ 👤 APEX Tracker Team  •  📖 8 min leestijd              │
│  └─────────────────────────────────────────────────────────┘
│                                                             │
│  ┌────────────────────────────────────────┐                │
│  │ 📋 KEY TAKEAWAYS                        │                │
│  │ ─────────────────────────────────────   │                │
│  │ • Belangrijkste punt 1                  │                │
│  │ • Belangrijkste punt 2                  │                │
│  │ • Belangrijkste punt 3                  │                │
│  │ • Belangrijkste punt 4                  │                │
│  └────────────────────────────────────────┘                │
│                                                             │
│  ┌─ IN DIT ARTIKEL ──────────────────────┐                 │
│  │ 1. Sectie 1                           │                 │
│  │ 2. Sectie 2                           │                 │
│  │ 3. Sectie 3                           │                 │
│  └───────────────────────────────────────┘                 │
│                                                             │
│  ════════════════════════════════════════                  │
│                                                             │
│  [ICON] SECTIE 1 TITEL (H2)                               │
│  ─────────────────────────                                 │
│                                                             │
│  Intro paragraaf (max 3 zinnen)                           │
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐
│  │ 💡 INFO BOX                                            │
│  │ Belangrijke informatie in een opvallende box           │
│  └─────────────────────────────────────────────────────────┘
│                                                             │
│  ### Subsectie (H3)                                        │
│  • Bullet point                                            │
│  • Bullet point                                            │
│                                                             │
│  ════════════════════════════════════════                  │
│                                                             │
│  [ICON] SECTIE 2 TITEL (H2)                               │
│  ─────────────────────────                                 │
│  ...                                                       │
│                                                             │
│  ════════════════════════════════════════                  │
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐
│  │ CONCLUSIE & VOLGENDE STAPPEN                           │
│  │                                                         │
│  │ Samenvatting in 2-3 zinnen.                            │
│  │                                                         │
│  │ [Bekijk onze oplossing →]                              │
│  └─────────────────────────────────────────────────────────┘
│                                                             │
│  ───────────────────────────────────────                   │
│  Gerelateerde bronnen                                      │
│  [Card] [Card] [Card]                                      │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                         FOOTER                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Deel 2: Nieuwe Componenten

### 1. KeyTakeaways Component (Nieuw)

Prominent box bovenaan elk artikel met 3-5 kernpunten.

| Prop | Type | Beschrijving |
|------|------|--------------|
| items | string[] | Lijst van 3-5 takeaways |

### 2. InfoBox Component (Nieuw)

Visueel opvallende boxes voor belangrijke info, waarschuwingen, tips.

| Prop | Type | Beschrijving |
|------|------|--------------|
| type | "info" / "warning" / "tip" / "important" | Bepaalt kleur en icoon |
| title | string | Optionele titel |
| children | ReactNode | Content |

### 3. SectionHeader Component (Nieuw)

H2 met icoon en visuele separator.

| Prop | Type | Beschrijving |
|------|------|--------------|
| icon | LucideIcon | Icoon voor de sectie |
| title | string | Sectie titel |
| id | string | Anchor ID |

### 4. QuickFactsTable Component (Nieuw)

Compacte tabel voor key-value pairs.

### 5. ArticleCTA Redesign

Subtielere, minder intrusieve versie - alleen aan het einde.

---

## Deel 3: ArticleLayout.tsx Wijzigingen

### Huidige Problemen

1. Breadcrumb zegt "Kennisbank" (moet "Bronnen")
2. Meta title bevat "Kennisbank"
3. Geen key takeaways sectie
4. Geen visuele separators tussen secties
5. CTA's verspreid door artikel

### Nieuwe Props

```typescript
interface ArticleLayoutProps {
  // Bestaand
  slug: string;
  titleKey: string;
  descriptionKey: string;
  category: string;
  categoryColor?: "default" | "secondary" | "destructive" | "outline";
  readingTime: number;
  publishDate: string;
  modifiedDate?: string;
  author?: string;
  keywords?: string[];
  children: ReactNode;
  
  // NIEUW
  keyTakeaways: string[];  // 3-5 belangrijkste punten
  categoryIcon?: LucideIcon;  // Icoon voor categorie
}
```

### Structurele Wijzigingen

1. Fix "Kennisbank" → "Bronnen" in breadcrumb en meta
2. Voeg KeyTakeaways sectie toe na header
3. Redesign Table of Contents (compacter, sticky optie)
4. Verwijder inline CTA's, behoud alleen end-CTA
5. Voeg visuele separators toe tussen main sections

---

## Deel 4: Artikel Content Restructurering

Elk van de 10 artikelen wordt aangepast met:

### Nieuwe Content Elementen

| Element | Waar | Doel |
|---------|------|------|
| Key Takeaways | Boven TOC | Direct de kernwaarde tonen |
| Section Icons | Bij elke H2 | Visuele navigatie |
| Info Boxes | Waar nodig | Highlight belangrijke info |
| Quick Facts | Waar nodig | Scanbare data |
| Simplified CTA | Alleen einde | Minder intrusief |

### Artikel-Specifieke Wijzigingen

| Artikel | Toe te voegen |
|---------|---------------|
| Chiron Wetgeving | Tijdlijn-visualisatie, boete-calculator concept |
| Boetes Vermijden | Risico-indicator, checklist-box |
| Automatische Ritregistratie | Vergelijkingstabel, tijdsbesparingsberekening |
| Fleet Management | KPI dashboard mockup, tip-boxes |
| API Integratie | Code blocks styling, endpoint-kaarten |
| Compliance Vlaanderen | Stappenplan-visualisatie, document-checklist |
| Veelgemaakte Fouten | Fout/oplossing cards, zelftest |
| Best Practices | Dagelijkse routine tijdlijn |
| Controle Voorbereiden | Document-checklist, procedure-flowchart |
| Digitalisering | ROI calculator, implementatie-roadmap |

---

## Deel 5: BlogIndexPage Updates

### Wijzigingen

1. Hero badge: "Kennisbank" → "Bronnen"
2. Hero title: Update naar "Bronnen" terminology
3. Verbeterde filtering UI
4. Prominentere featured articles

---

## Technische Implementatie

### Bestanden te Wijzigen

| Bestand | Wijzigingen |
|---------|-------------|
| `src/components/blog/ArticleLayout.tsx` | Nieuwe layout, keyTakeaways prop, breadcrumb fix |
| `src/components/blog/ArticleCTA.tsx` | Subtielere design, alleen "banner" variant behouden |
| `src/components/blog/TableOfContents.tsx` | Compactere styling, betere visuele integratie |
| `src/pages/blog/BlogIndexPage.tsx` | "Kennisbank" → "Bronnen" in hero |
| `src/i18n/locales/nl.json` | Breadcrumb, hero teksten |
| `src/i18n/locales/en.json` | Idem |
| `src/i18n/locales/fr.json` | Idem |
| Alle 10 artikel-bestanden | Key takeaways, info boxes, sectie-iconen |

### Nieuwe Bestanden

| Bestand | Beschrijving |
|---------|--------------|
| `src/components/blog/KeyTakeaways.tsx` | Takeaways box component |
| `src/components/blog/InfoBox.tsx` | Highlight boxes component |
| `src/components/blog/SectionHeader.tsx` | Sectie header met icoon |

---

## Implementatie Volgorde

1. **Stap 1**: Nieuwe helper componenten maken (KeyTakeaways, InfoBox, SectionHeader)
2. **Stap 2**: ArticleLayout.tsx herschrijven met nieuwe structuur
3. **Stap 3**: i18n updates ("Kennisbank" → "Bronnen" overal)
4. **Stap 4**: BlogIndexPage hero updates
5. **Stap 5**: Eerste 3 artikelen updaten (Wetgeving, Boetes, Ritregistratie)
6. **Stap 6**: Resterende 7 artikelen updaten
7. **Stap 7**: ArticleCTA simplificeren

---

## SEO Behoud

### Wat Behouden Blijft
- Alle 10 unieke URLs
- ArticleSchema per pagina
- Keywords en meta descriptions
- Canonical URLs
- Internal linking

### Wat Verbeterd Wordt
- Consistente "Bronnen" branding (betere brand recognition)
- Betere UX signals (lagere bounce rate verwacht)
- Scanbare content (Featured Snippets potentieel)
- Key Takeaways als potentiële rich snippet bron

---

## Geschatte Omvang

| Onderdeel | Bestanden | Complexiteit |
|-----------|-----------|--------------|
| Nieuwe componenten | 3 | Laag |
| Layout redesign | 1 | Medium |
| i18n updates | 3 | Laag |
| Index page | 1 | Laag |
| 10 artikelen | 10 | Medium per stuk |
| **Totaal** | ~18 | |

