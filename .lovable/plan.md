# Plan: Google Ads-conversie "Klik op telefoonnummer"

## Inventaris tel:-links (gecontroleerd)

Publiek, telt mee:
- `src/components/blog/ArticleCTA.tsx:45`: `tel:+32468350640` ("Bel ons"), gebruikt in alle blogartikels via `ArticleLayout`.

Publiek, maar geen tel:-link (telt dus niet):
- De "Bel ons"-knop op de homepage (`onboarding/Footer.tsx:31-35`, `footer.contactUs`) linkt naar `/contact`. Het is geen `tel:`-link en levert dus geen conversie op. Ik laat dit ongewijzigd, want teksten en knoppen vallen buiten scope.
- `src/components/onboarding/CompanyInfoSection.tsx:43` heeft wel `tel:+32468350640`, maar het onderdeel wordt nergens gebruikt. Zou het later op een publieke pagina komen, dan telt het automatisch mee.

App-schermen, mogen nooit tellen: `RideCard.tsx:46` (/driver), `ProactiveHelpTab.tsx:189` (/admin), `CallBlockSession.tsx:148`, `CallBlockPrep.tsx:99` en `LeadNotesList.tsx:117` (/crm). `CrmPipelineTab.tsx:343` gebruikt `window.open('tel:…')` en geen link, dus de klikdetectie ziet die nooit.

## Hoe "publiek" bepaald wordt

Geen lijst van toegestane pagina's, maar een vaste lijst van uitsluitingen. Zo tellen nieuwe marketingpagina's, blogartikels en de 404-pagina vanzelf mee. De lijst volgt `SubdomainRouter.tsx`:
- Host `driver.`, `manager.` of `admin.` → nooit (daar draaien alleen app-schermen).
- In de preview: `?subdomain=driver|manager|admin` → nooit.
- Paden die beginnen met `/manager`, `/admin`, `/driver`, `/crm` (ook `/crm/login`), `/book/` (boekingspagina van een klant), `/forgot-password`, `/reset-password` of `/unsubscribe` → nooit.
- Native app (`isNative()`) → nooit. Die check zit al in `suppressed()` en `trackConversion()`.
- Al het andere op het hoofddomein telt als publiek: `/`, `/contact`, `/chiron-*`, `/blog/*`, `/taxibedrijf-starten`, juridische pagina's, `/status`, de 404-pagina enz.

Admin preview en platform-admin werken alleen binnen `/manager` en `/admin`, en die zijn al uitgesloten.

## Wijzigingen

### 1. `src/lib/analytics/conversions.ts` (code toevoegen, bestaande code ongewijzigd)

```ts
// in CONVERSIONS:
  phoneClick: 'AW-18011519566/QYJ9COHmyMIdEM70x4xD',

const APP_PATH_PREFIXES = ['/manager', '/admin', '/driver', '/crm', '/book/', '/forgot-password', '/reset-password', '/unsubscribe'];
const APP_SUBDOMAINS = ['driver', 'manager', 'admin'];

export function isPublicMarketingLocation(loc: Pick<Location, 'hostname' | 'pathname' | 'search'> = window.location): boolean {
  if (APP_SUBDOMAINS.some((s) => loc.hostname.startsWith(s + '.'))) return false;
  const forced = new URLSearchParams(loc.search).get('subdomain');
  if (forced && APP_SUBDOMAINS.includes(forced)) return false;
  const path = loc.pathname.toLowerCase();
  return !APP_PATH_PREFIXES.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p.endsWith('/') ? p : p + '/') || path.startsWith(p));
}

/** Public phone-number click: at most once per day/session via existing gtag dedupe. */
export function trackPhoneClick(ctx?: ConversionContext): void {
  if (suppressed(ctx) || !isPublicMarketingLocation()) return;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
  trackConversion(CONVERSIONS.phoneClick, { value: 1, currency: 'EUR', dedupeKey: 'phone_' + day });
}

let phoneListenerInstalled = false;
export function installPhoneClickTracking(): void {
  if (isNative() || phoneListenerInstalled || typeof document === 'undefined') return;
  phoneListenerInstalled = true;
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('a[href^="tel:" i]') : null;
    if (el) trackPhoneClick();
  }, { capture: true, passive: true });
}
```
(De padvergelijking schrijf ik in de echte code eenvoudiger: `path === p || path.startsWith(p + '/')`, en voor `/book/` gewoon `startsWith`.)

- Gedelegeerd: één listener op `document` in de capture-fase. Daardoor telt de klik ook als een onderdeel `stopPropagation` aanroept. De listener is `passive`, roept nooit `preventDefault` aan en is synchroon (alleen een push in de gtag-queue), dus de link opent meteen.
- Dedupe gebruikt de bestaande logica in `gtag.ts`. Zonder marketingtoestemming houdt alleen het geheugen bij wat al verzonden is, dus geen opslag. Met toestemming komt er ook een `localStorage`-sleutel `apex_conv_phone_<datum>` bij, zoals bij de andere conversies. Resultaat: hoogstens één keer per bezoek, en met toestemming hoogstens één keer per dag. Dat past bij de telling "Eén".
- Consent Mode blijft ongewijzigd: het event gaat via `queue()` en dus via de bestaande `dataLayer`/gtag.

### 2. `src/main.tsx` (1 import + 1 regel, meteen na `initializeAds()`)

```ts
import { installPhoneClickTracking } from "@/lib/analytics/conversions";
installPhoneClickTracking();
```
`gtag.ts` en de consentlogica blijven onaangeroerd.

### 3. Nieuw testbestand `src/lib/analytics/phoneClick.test.ts` (vitest, jsdom)

`window.gtag`/`dataLayer` worden gemockt zoals in de bestaande `gtagConversion.test.ts`, en `isNative` wordt gemockt.
- Klik op `<a href="tel:+32468350640">` met pad `/` → precies één `['event','conversion',{ send_to:'AW-18011519566/QYJ9COHmyMIdEM70x4xD', value:1, currency:'EUR' }]`. Een tweede klik voegt niets toe.
- Klik op een element binnen de link (bv. een icoon-span) → telt ook.
- Pad `/manager`, `/admin`, `/driver`, `/crm` en `/crm/login` → geen conversie. Een host die begint met `manager.` → geen conversie.
- `isNative()` true → geen listener en geen conversie.
- `MouseEvent` met `cancelable: true` → `defaultPrevented` blijft `false`.
- Klik op een gewone link (`/contact`) → geen conversie.
- Zonder marketingtoestemming → er wordt niets in `localStorage` geschreven.

Daarna draai ik de volledige suite (`--maxWorkers=2`) en controleer ik de build-log. In de preview klik ik op een blogartikel op "Bel ons" en controleer ik de conversie in `dataLayer`, en op `/admin` controleer ik dat er niets verschijnt.

## Acceptatie
- Diff: alleen `conversions.ts`, `main.tsx` (2 regels) en het nieuwe testbestand. `AGENTS.md` krijgt één regel over de uitsluitingslijst.
- Bestaande conversies, consent, gtag-initialisatie, teksten en app-schermen blijven ongewijzigd.
