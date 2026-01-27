

# Beide formulieren tonen: Demo Request + Registratie

## Huidige situatie

Op dit moment in `OnboardingPage.tsx` (regel 91-95) wordt er geschakeld tussen de twee formulieren:
- Standaard: `DemoRequestForm` wordt getoond
- Na klik op "Direct registreren": `RegistrationForm` wordt getoond

Dit betekent dat bezoekers die direct willen registreren eerst door de demo form moeten klikken.

## Gewenste situatie

Beide opties zichtbaar naast elkaar, zodat bezoekers zelf kunnen kiezen:
- **Links**: Demo Request (lage drempel) — "Vraag een demo aan"
- **Rechts**: Directe Registratie (hogere commitment) — "Direct starten"

```text
DESKTOP LAYOUT:
┌─────────────────────────────────────────────────────────────┐
│                    Kies uw startpunt                        │
│                                                             │
│  ┌─────────────────────┐    ┌─────────────────────┐         │
│  │  📅 Demo aanvragen   │    │  🏢 Direct starten   │         │
│  │                     │    │                     │         │
│  │  Naam              │    │  Bedrijfsnaam       │         │
│  │  Email             │    │  KBO-nummer         │         │
│  │  Telefoon          │    │  BTW-nummer         │         │
│  │  Vlootgrootte      │    │  Contactpersoon     │         │
│  │                     │    │  Email              │         │
│  │  [Demo aanvragen]   │    │  Telefoon           │         │
│  │                     │    │                     │         │
│  │  "Binnen 24u       │    │  [Account aanmaken] │         │
│  │   nemen wij        │    │                     │         │
│  │   contact op"      │    │  "Direct toegang    │         │
│  │                     │    │   tot dashboard"    │         │
│  └─────────────────────┘    └─────────────────────┘         │
│                                                             │
│  ↑ Laagdrempelig            ↑ Direct commitment             │
└─────────────────────────────────────────────────────────────┘

MOBILE LAYOUT (gestapeld):
┌─────────────────────────────┐
│     Kies uw startpunt       │
│                             │
│  [Demo aanvragen tab]       │
│  [Direct starten tab]       │
│                             │
│  ┌───────────────────────┐  │
│  │  (Actieve form)       │  │
│  │                       │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

## Technische aanpak

### Wijzigingen

**1. `src/pages/OnboardingPage.tsx`**
- Vervang de toggle-logica door een 2-koloms layout (desktop) of tabs (mobile)
- Beide formulieren altijd aanwezig in de DOM
- Desktop: naast elkaar met gelijke hoogte
- Mobile: tabs om te wisselen (demo | registreer)

**2. `src/components/onboarding/DemoRequestForm.tsx`**
- Verwijder de `onSwitchToFullForm` prop en de bijbehorende link
- Het formulier staat nu standalone

**3. `src/components/onboarding/RegistrationForm.tsx`**
- Geen wijzigingen nodig, werkt al standalone

**4. Nieuwe i18n keys toevoegen**
- "Kies uw startpunt" titel
- Tab labels voor mobile view
- Eventuele subtitels voor elke kolom

### Layout specificaties

**Desktop (md en groter):**
```
- Grid met 2 kolommen
- Gap van 8 (2rem)
- Beide kolommen gelijke breedte
- Max-width van container naar 4xl verhogen
```

**Mobile:**
```
- Tabs component bovenaan
- Smooth animatie bij wisselen
- Demo tab standaard actief (laagdrempelig)
```

## Voordelen

1. **Geen verborgen opties** — beide paden direct zichtbaar
2. **Gebruiker kiest zelf** — geen gedwongen flow
3. **Duidelijk verschil** — visueel onderscheid tussen laagdrempelig en commitment
4. **Sneller voor beslissers** — wie direct wil registreren hoeft niet door demo form

