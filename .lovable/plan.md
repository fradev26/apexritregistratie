

## Plan: Installatie-instructies voor mobiele gebruikers (iOS & Android)

### Overzicht
Maak een herbruikbaar `InstallAppBanner` component dat automatisch detecteert of de gebruiker op iOS of Android zit, en de juiste stap-voor-stap installatie-instructies toont. Toon dit op drie plekken: Driver login scherm, Driver dashboard, en de onboarding/landing page Driver App sectie.

### Nieuw component

**`src/components/InstallAppBanner.tsx`**

- Detecteer platform via `navigator.userAgent`: iOS (iPhone/iPad) vs Android vs desktop
- Toon alleen op mobiel (desktop = verborgen)
- Dismissable (met localStorage flag `install-banner-dismissed`)
- Inhoud per platform:
  - **iOS**: "Tik op het Deel-icoon (⬆️) → 'Zet op beginscherm'"
  - **Android**: "Tik op het menu (⋮) → 'Toevoegen aan startscherm'" of gebruik de native `beforeinstallprompt` event als beschikbaar
- Compact card/alert stijl met iconen, afsluitbaar
- Gebruik `useTranslation` voor NL/FR/EN teksten

### Integratie op 3 plekken

1. **`src/components/driver/DriverLoginScreen.tsx`** — Voeg `<InstallAppBanner />` toe onder het login formulier
2. **`src/components/driver/DriverDashboard.tsx`** — Voeg `<InstallAppBanner />` toe bovenaan het dashboard (onder de offline indicator)
3. **`src/components/onboarding/DriverAppSection.tsx`** — Voeg een subtielere versie toe onder de "Bekijk Driver App" knop, alleen zichtbaar op mobiel

### Vertalingen

Voeg keys toe aan `src/i18n/locales/nl.json`, `en.json`, `fr.json` onder `installApp`:
- `installApp.title`: "Installeer als app"
- `installApp.iosStep1`: "Tik op het Deel-icoon (⬆️) onderaan"
- `installApp.iosStep2`: "Kies 'Zet op beginscherm'"
- `installApp.androidStep1`: "Tik op het menu (⋮) rechtsboven"
- `installApp.androidStep2`: "Kies 'Toevoegen aan startscherm'"
- `installApp.androidInstall`: "Installeer"
- `installApp.dismiss`: "Begrepen"

### Technische details

- Platform detectie: `/(iPhone|iPad|iPod)/i` voor iOS, `/Android/i` voor Android
- `beforeinstallprompt` event opvangen voor Android native install prompt
- Standalone check: `window.matchMedia('(display-mode: standalone)').matches` — verberg banner als app al geïnstalleerd is
- Geen PWA service worker wijzigingen nodig (manifest.json bestaat al)

