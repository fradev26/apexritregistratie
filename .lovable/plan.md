

# Hero Sectie Vereenvoudigen

## Doel
De hero sectie minder druk maken door drie elementen te verwijderen die visueel afleiden van de kernboodschap.

## Te Verwijderen Elementen

| Element | Locatie (regels) | Beschrijving |
|---------|------------------|--------------|
| Target Audience Badge | 22-26 | "Voor zaakvoerders, planners en fleet managers" |
| Legal Risk Warning | 49-56 | Amber waarschuwingsbox over €250-€500 boetes |
| Phone CTA Button | 68-79 | Secundaire telefoon button met +32 495 81 60 06 |

## Resultaat Na Wijziging

De hero bevat dan alleen nog:
- Logo + branding (APEX Tracker)
- Headline ("Ritregistratie is verplicht. Inspectie-boetes zijn vermijdbaar.")
- Subtekst
- Één primaire CTA button ("Maak uw registratie inspectie-proof")
- Company credentials (Frades BV, onderaan)

## Visuele Impact

```
┌──────────────────────────────────────────┐
│                                          │
│          [APEX Logo] APEX Tracker        │
│         Automatische ritregistratie      │
│                                          │
│     Ritregistratie is verplicht.         │
│     Inspectie-boetes zijn vermijdbaar.   │
│                                          │
│     APEX Tracker automatiseert uw        │
│     wettelijke Chiron-registratie...     │
│                                          │
│   [ Maak uw registratie inspectie-proof ]│
│                                          │
│     ─────────────────────────────        │
│     Frades BV • Gent • KBO...            │
│                                          │
└──────────────────────────────────────────┘
```

## Technische Wijzigingen

### Bestand: `src/components/onboarding/HeroSection.tsx`

1. **Verwijder imports** die niet meer nodig zijn:
   - `AlertTriangle` (voor warning box)
   - `Phone` (voor telefoon button)
   - `Building2` (voor target audience badge)
   - `Badge` component

2. **Verwijder JSX elementen**:
   - Target Audience Badge sectie (regels 22-26)
   - Legal risk warning div (regels 49-56)
   - Secondary CTA button (regels 68-79)

## Opmerking

De verwijderde informatie (doelgroep, boetes, telefoonnummer) is nog steeds beschikbaar op andere plekken:
- **Doelgroep**: `TargetAudienceBadge` component (aparte sectie)
- **Boete-risico**: `InspectionTimeline` en `ProblemSection`
- **Telefoon**: Footer en WhatsApp button

