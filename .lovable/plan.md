
# iOS PWA Safe Area Glitch Oplossen

## Probleem

Wanneer de landingspagina wordt toegevoegd aan het iPhone thuisscherm (PWA standalone modus), ontstaat er een visuele glitch:
- Grote lege ruimte tussen de navbar en de hero content
- De navbar overlapt met de iOS statusbalk (tijd, signaal, batterij)

## Oorzaak

1. **Navbar** staat op `fixed top-0` zonder rekening te houden met de iOS safe area inset
2. **HeroSection** heeft `pt-24` voor navbar-ruimte, maar in PWA modus komt daar de safe area inset (~47px) bovenop
3. `apple-mobile-web-app-status-bar-style: black-translucent` laat content onder de statusbalk schuiven

## Oplossing

### 1. Navbar.tsx - Safe area toevoegen

De navbar moet de iOS safe area respecteren zodat deze niet onder de statusbalk valt:

```tsx
// Voeg pt-safe toe aan de nav element
<nav 
  className={`fixed top-0 left-0 right-0 z-40 pt-safe transition-all duration-300 ...`}
>
```

### 2. HeroSection.tsx - Padding aanpassen

De hero sectie moet rekening houden met zowel de navbar hoogte als de safe area:

```tsx
// Wijzig pt-24 naar een waarde die werkt in beide contexten
// Gebruik pt-20 (80px) als basis, de navbar is 64px + pt-safe zorgt voor safe area
<section className="relative min-h-[85vh] md:min-h-[80vh] flex flex-col items-center justify-center px-4 sm:px-6 py-20 pt-20">
```

De `pt-safe` op de navbar voegt automatisch de iOS safe area toe (alleen wanneer nodig), dus de hero heeft geen extra compensatie nodig.

## Technische Details

| Bestand | Wijziging |
|---------|-----------|
| `src/components/onboarding/Navbar.tsx` | `pt-safe` toevoegen aan nav element |
| `src/components/onboarding/HeroSection.tsx` | `pt-24` wijzigen naar `pt-20` |

## Resultaat

- In normale browser: Navbar start op top-0, geen extra padding
- In iOS PWA: Navbar krijgt automatisch padding voor safe area
- Hero sectie heeft consistente afstand tot navbar in beide contexten
