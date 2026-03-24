

# Plan: Visuele Onevenheden Corrigeren op Nieuwe SEO-Pagina's

## Gevonden Problemen

### 1. Oneven Card Grids (orphan cards bij tablet-breedte)

Drie pagina's hebben **9 cards** in een `sm:grid-cols-2 lg:grid-cols-3` grid. Op tablet (sm breakpoint) levert dit 4 volledige rijen + 1 alleenstaande kaart op de laatste rij op:

| Pagina | Sectie | Aantal cards | Probleem |
|--------|--------|-------------|----------|
| `/taxibedrijven` | "Eén Platform voor Uw Hele Taxibedrijf" | 9 | Orphan card op sm |
| `/dashboard` | "Wat U Ziet in het Dashboard" | 9 | Orphan card op sm |
| `/rittenplanning` | "Alles voor Uw Rittenbeheer" | 9 | Orphan card op sm |

**Oplossing**: Reduceer naar 6 cards (deelbaar door 2 en 3) of verhoog naar 8 (deelbaar door 2). Aanbevolen: reduceer naar **6** door de minst essentiële items samen te voegen of te verwijderen.

### 2. Inconsistente FAQ-styling

| Pagina | FAQ-structuur |
|--------|--------------|
| `/voertuigbeheer` | `CardHeader > CardTitle` + `CardContent > p` |
| Alle andere pagina's | `CardContent > h3 + p` (platter, compacter) |

**Oplossing**: VoertuigbeheerPage FAQ aanpassen naar het standaardpatroon (`CardContent > h3 + p`).

### 3. Inconsistente FAQ-container breedte

| Pagina | FAQ max-width |
|--------|--------------|
| `/voertuigbeheer` | `max-w-4xl` |
| Alle andere pagina's | `max-w-3xl` |

**Oplossing**: Standaardiseren op `max-w-3xl`.

## Samenvatting wijzigingen

1. **TaxibedrijvenPage.tsx** - Solution grid: 9 → 6 cards
2. **DashboardFeaturePage.tsx** - Features grid: 9 → 6 cards
3. **RittenplanningPage.tsx** - Features grid: 9 → 6 cards
4. **VoertuigbeheerPage.tsx** - FAQ styling + container breedte harmoniseren

Totaal: 4 bestanden, puur cosmetische aanpassingen.

