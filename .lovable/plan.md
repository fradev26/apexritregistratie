# Vijf kleine fixes in de manager-omgeving (alleen front-end + vertalingen)

Edge functions, de database en de Stripe-logica worden niet aangeraakt. Alle nieuwe teksten komen in `src/i18n/locales/{nl,en,fr}.json`.

## 1. Knop "Start 7-daagse gratis trial" blijft klikbaar
- Bestand: `src/components/manager/tabs/SubscriptionTab.tsx`. Op de knop staat nu `disabled={!selectedPlan || !termsAccepted || …}`.
- Aanpak:
  - `!termsAccepted` verdwijnt uit `disabled`. De voorwaarden voor het plan, de verwerking en Billit blijven staan.
  - Nieuwe state `termsError`. Klik je zonder vinkje, dan wordt `termsError` true, krijgt het vinkje de focus (ref op `Checkbox`) en stopt de functie vóór `handleActivate`. Er gaat dus geen aanroep naar `create-trial-checkout`.
  - Bij een fout krijgt de vinkjeskaart `border-destructive` en de Checkbox `aria-invalid` + `aria-describedby="terms-error"`. Onder het vinkje komt `<p id="terms-error" role="alert" className="text-sm text-destructive">`.
  - Zodra het vinkje aangezet wordt, gaat de fout weg.
- Nieuwe sleutel: `manager.subscription.termsRequired`
  - nl: "Vink eerst de voorwaarden aan"
  - en: "Please accept the terms first"
  - fr: "Veuillez d'abord accepter les conditions"
- Test: klik zonder vinkje → de melding is zichtbaar, `aria-invalid="true"`, het vinkje heeft de focus en `functions.invoke` is niet aangeroepen.

## 2. Juiste melding na Checkout met proef
- Bestand: `src/components/manager/ManagerLayout.tsx`, in `advanceToFleet`.
- Aanpak: `advanceToFleet` krijgt de status mee (uit de verify-respons of de fallback-poll). Bij `trialing` haalt de app `companies.trial_ends_at` op met een gewone leesquery en toont `paymentMethodRegistered` met de datum. Ontbreekt de datum, dan verschijnt `paymentMethodRegisteredNoDate`. Bij een andere status blijft `paymentSuccess` staan.
- Nieuwe sleutels:
  - `manager.subscription.paymentMethodRegistered`
    - nl: "Betaalmethode geregistreerd. Uw gratis proef loopt tot {{date}}; vandaag betaalt u niets."
    - en en fr als vertaling van deze tekst.
  - `manager.subscription.paymentMethodRegisteredNoDate`: dezelfde tekst zonder datum.
- De keuze voor de melding komt in een kleine pure helper `src/lib/checkoutReturnMessage.ts`.
- Test: `trialing` geeft de proefmelding met de datum, `active` geeft de bestaande melding.

## 3. Eén duidelijke toestand tijdens of na de proef
- Bestanden: `SubscriptionTab.tsx` en `src/components/manager/subscription/TrialBanner.tsx`.
- Oorzaak:
  - De kaart "Abonnement Actief" wordt getoond voor elke `subscribed`, dus ook bij `trialing`.
  - Bovenaan toont de tekst `activeStripeDescription` "U betaalt automatisch".
  - De TrialBanner toont daarnaast apart "Proefperiode loopt".
  - De melding "Opgezegd" komt er nog bovenop.
- Aanpak:
  - `loadCancellationState` bewaart ook `subscription_status` en `trial_ends_at`. Die worden al opgevraagd.
  - Status `trialing` zonder stopzetting:
    - De titel wordt `trialSubscriptionTitle` ("Proefabonnement") met een oranje accent in plaats van groen.
    - De tekst wordt `trialSubscriptionText` ("Uw gratis proef loopt tot {{date}}. De eerste afschrijving gebeurt op {{date}} via uw geregistreerde betaalmethode.").
  - Status `trialing` met stopzetting gepland:
    - De titel wordt `trialStoppedTitle` ("Proef gestopt").
    - De tekst wordt `trialStoppedText` ("Eindigt op {{date}}, er wordt niets afgeschreven.").
    - De aparte melding "Opgezegd" valt weg.
  - Betaald abonnement met stopzetting gepland:
    - De tekst over automatisch betalen wordt vervangen door de bestaande `cancelScheduledText`.
    - De melding "Opgezegd" valt weg, zodat de toestand maar één keer genoemd wordt.
  - De TrialBanner wordt niet getoond als de stopzetting gepland is. De kaart toont dan de enige toestand.
  - Tijdens een lopende proef blijft de banner staan (aftelling plus de knop naar het betaalportaal). De kaart zegt dan niets meer dat ermee in tegenspraak is.
- Nieuwe sleutels (nl/en/fr): `manager.subscription.trialSubscriptionTitle`, `trialSubscriptionText`, `trialStoppedTitle`, `trialStoppedText`.
- De keuze van de toestand komt in een pure helper `subscriptionCardState({status, cancelAtPeriodEnd, isStripeBilled})` met de uitkomsten `trial | trialStopped | active | activeCancelling | manual`.
- Test: de vier combinaties geven de verwachte toestand. Een rendertest controleert dat er bij `trialing` geen "U betaalt automatisch" in beeld staat.

## 4. Enkelvoud en meervoud bij "voertuigen"
- Bevestigde plekken:
  - `src/components/onboarding/RegistrationForm.tsx:220` toont `{pricing.plans.X.vehicles} {pricing.vehicleCount}`. Dat geeft "1 voertuigen".
  - `PricingPlanSelector.tsx:155` en `SubscriptionTab.tsx:689` gebruiken `vehiclesSingular` met count, maar die sleutel heeft geen meervoudsvorm.
- Aanpak:
  - Nieuwe sleutel `pricing.vehicleLabel_one` / `_other`. In het nl wordt dat "voertuig" / "voertuigen", in en en fr de gewone vertaling.
  - Op de registratiekaart gebruikt de app `t('pricing.vehicleLabel', { count })`, met count uit het minimum aantal voertuigen van het plan. Voor "2-5" en "11+" blijft de bestaande bereiktekst staan, met daarachter de meervoudsvorm.
  - `vehiclesSingular` krijgt `_one` / `_other`-varianten in de drie talen.
  - Bij de uitvoering doorzoek ik alle bestanden nog eens op `{{count}}` naast voertuig/vehicle/véhicule zonder meervoudsregel en pas ik die plekken op dezelfde manier aan.
- Test: in de nl-bundel geeft `t('pricing.vehicleLabel', {count:1})` "voertuig" en `{count:2}` "voertuigen". De registratiekaart met Starter toont "1 voertuig".

## 5. Onvertaalde knop "common.retry"
- Gevonden: `ManagerLayout.tsx:380`. Dit is het laadscherm van de facturatiecontrole, met de knoppen "Opnieuw proberen" en "Uitloggen".
- Wanneer verschijnt het: zolang `!billing.gate || billing.error`. Het staat dus ook bij elke normale laadbeurt kort in beeld, vóór de facturatiecontrole antwoordt, en niet alleen bij een fout. Dat verklaart waarom de knop "kort zichtbaar" was. `common.retry` bestaat niet in de vertalingen, dus de sleutel zelf verscheen op de knop.
- Wijst dit op een echt foutpad? Dat kan ik niet bevestigen. Bij de uitvoering bekijk ik eerst de logboeken van de preview op mislukte billing-gate-aanvragen. Vind ik er, dan meld ik dat apart en wijzig ik daar niets aan.
- Aanpak:
  - Nieuwe sleutel `common.retry`: nl "Opnieuw proberen", en "Try again", fr "Réessayer".
  - De knoppen "Opnieuw proberen" en "Uitloggen" verschijnen alleen nog als `billing.error` gezet is. Bij gewoon laden blijft alleen de spinner staan. Dat is puur weergave, de controle zelf verandert niet.
- Test: zonder fout is de knop niet zichtbaar, met fout verschijnt "Opnieuw proberen". Daarnaast een vertaaltest die controleert dat `common.retry` in nl, en en fr bestaat.

## Controle
- De volledige testsuite met `--maxWorkers=2`, plus het build-log.
