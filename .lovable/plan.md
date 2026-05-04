# Fix Tarieven-tab copywriting + vertalingen

Component `PricingConfigCard` leest `manager.pricing.*`, maar dat namespace is in alle 3 locales al in gebruik voor het abonnement (vehicle pricing plan). Daardoor toont de Tarieven-tab "Kies uw abonnement" en rauwe sleutels voor velden/preview/fallback.

## Wijzigingen

### 1. `src/components/manager/dashboard/tabs/PricingConfigCard.tsx`
Vervang alle 14 voorkomens van `manager.pricing.` → `manager.ridePricing.` (geen logica-wijziging).

### 2. `src/i18n/locales/{nl,en,fr}.json`
Voeg nieuw blok `manager.ridePricing` toe vlak boven het bestaande `manager.pricing`-blok met keys: `title`, `description`, `fallbackNotice`, `startFee`, `perKm`, `perMin`, `minPrice`, `previewLabel`, `saved`, `validationError`, `errRequired`, `errNegative`, `errTooLarge`, `errInvalid`.

NL: "Tarieven per rit" / EN: "Per-ride pricing" / FR: "Tarifs par course".

Bestaand `manager.pricing`-blok (abonnement) blijft ongemoeid.
