## Doel

De publieke booking-link in het Manager Dashboard moet altijd `https://apextracker.be/book/{slug}` tonen, ongeacht of de manager op `manager.apextracker.be`, een preview-URL of localhost zit. Ook de iframe-snippet moet naar dit domein verwijzen.

## Wijzigingen

### 1. `src/components/manager/tabs/ManagerBookingLinkTab.tsx`
- Vervang `const origin = window.location.origin` door een vaste publieke basis-URL `https://apextracker.be`.
- `bookingUrl` wordt: `https://apextracker.be/book/{slug}`.
- De iframe-snippet `embed` gebruikt automatisch deze nieuwe URL.
- De lokale iframe-preview (onderaan dezelfde tab) blijft hetzelfde gedrag houden — deze laadt dan de productie-URL in de preview, wat correct is voor de eindgebruiker.

### 2. (Optioneel, aanbevolen) Constante centraliseren
- Voeg in `src/lib/utils.ts` (of een nieuw bestand `src/config/publicUrls.ts`) toe:
  ```ts
  export const PUBLIC_BOOKING_BASE_URL = "https://apextracker.be";
  ```
- Importeer deze in `ManagerBookingLinkTab.tsx`, zodat we later eenvoudig kunnen aanpassen indien nodig (bv. staging-domein).

## Niet aangepast

- De route `/book/:slug` in `SubdomainRouter.tsx` blijft ongewijzigd; deze werkt al correct op het hoofd-domein (apextracker.be).
- Geen DNS-/hostingwijzigingen nodig: `apextracker.be` is al de actieve custom domain.
- Geen edge function aanpassingen — `public-booking` en `public-maps-proxy` blijven werken via hun directe Supabase endpoints.

## Verificatie

Na implementatie:
- Manager Dashboard → "Booking link" tab toont: `https://apextracker.be/book/<slug>`.
- Snippet bevat exact dezelfde URL.
- Klikken op "Openen" opent de pagina op apextracker.be.
