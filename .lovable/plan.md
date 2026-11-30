# Fix: "Start 7 dagen gratis" (hero + footer) crasht

## Oorzaak (bevestigd)
`HeroSection.tsx` r.57, `Footer.tsx` r.27 en `UrgencySection.tsx` r.33 geven `onScrollToForm` direct aan `onClick`, waardoor het klik-event als `plan` in `OnboardingPage.scrollToForm` (r.51-57) belandt en in de history-state gaat → `DataCloneError` vóór het scrollen.

## Wijzigingen (alleen deze bestanden)
1. `src/components/onboarding/HeroSection.tsx` r.57, `Footer.tsx` r.27, `UrgencySection.tsx` r.33:
   `onClick={onScrollToForm}` → `onClick={() => onScrollToForm()}` (Footer: `onScrollToForm?.()` niet nodig, knop staat al binnen `onScrollToForm &&`).
2. `src/pages/OnboardingPage.tsx`:
   - import `PRICING_TIERS` naast `TierKey` uit `@/config/pricing`.
   - in `scrollToForm`:
     ```ts
     const validPlan: TierKey | undefined =
       typeof plan === 'string' && Object.prototype.hasOwnProperty.call(PRICING_TIERS, plan) ? plan : undefined;
     const validBilling = billing === 'yearly' ? 'yearly' : 'monthly';
     ```
     en verder `validPlan`/`validBilling` gebruiken (zelfde gedrag: zonder plan → plan/billing uit URL, state null, smooth scroll naar formRef). Waarde voor jaarlijks wordt eerst gecontroleerd tegen het bestaande `SignupPlan['billing']`-type.
3. Nieuw testbestand `src/pages/__tests__/OnboardingPage.scrollToForm.test.tsx`: OnboardingPage renderen in MemoryRouter (zware secties en SEO gemockt), `Element.prototype.scrollIntoView` mocken.
   - klik hero-CTA → geen exception, `scrollIntoView` aangeroepen, URL zonder `plan=`/`[object`.
   - klik footer-CTA → idem.
   - prijskaart-callback (gemockte PricingSection roept `onSelectPlan('team','monthly')`) → URL bevat `plan=team&billing=monthly`.

## Test
`bunx vitest run` voor het nieuwe bestand + volledige suite; daarna Playwright op `/`: hero- en footerknop klikken, scrollpositie en console zonder errors controleren.

## Buiten scope
Analytics/consent, conversies, RegistrationForm, Stripe, teksten, styling, andere `*Page.tsx`.
