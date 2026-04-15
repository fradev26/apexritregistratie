

## Diagnose: Waarom abonnementen en API-koppelingen niet zichtbaar zijn

### Gevonden oorzaken

**Probleem 1: Stripe email lookup is hoofdlettergevoelig**

De `check-subscription` functie zoekt klanten in Stripe met `stripe.customers.list({ email, limit: 1 })`. Deze API-call is **case-sensitive**. Als een klant zich registreerde met `Ionmobiliteitplus@yahoo.com` maar de auth email `ionmobiliteitplus@yahoo.com` is (of andersom), wordt de klant niet gevonden en retourneert de functie `subscribed: false`.

Hetzelfde geldt voor `create-checkout`: die maakt de Stripe-klant aan met het auth-email, maar als de klant later via een ander pad binnenkomt (bijv. hoofdletters verschil), matcht de lookup niet.

**Oplossing**: Email altijd `.toLowerCase()` normaliseren in zowel `check-subscription` als `create-checkout` voordat de Stripe lookup plaatsvindt.

**Probleem 2: PRODUCT_TO_TIER mapping is verouderd**

`check-subscription` bevat een hardcoded `PRODUCT_TO_TIER` mapping met **oude** product-ID's (`prod_Tn9Y...`), terwijl `create-checkout` **nieuwe** product-ID's gebruikt (`prod_Tso8...` voor monthly, `prod_Tsok...` voor yearly). Zelfs als de subscription WEL gevonden wordt, resulteert dit in `tierName: "Unknown"` — wat de UI kan verwarren en mogelijk als "niet geabonneerd" kan overkomen.

**Oplossing**: De `PRODUCT_TO_TIER` mapping updaten met alle huidige product-ID's (monthly + yearly).

**Probleem 3: Chauffeurs zien "geen API-koppeling" door race-conditie bij config-laden**

In `DriverApp.tsx` wordt de API-verbindingsstatus eenmalig geladen bij het mounten van de component. Als de query faalt of traag is, staat `hasApiConnection` op `false` terwijl de credentials wel degelijk bestaan. Er is geen retry-mechanisme.

**Oplossing**: Een herlaadmechanisme toevoegen zodat chauffeurs de config kunnen herladen, en de query robuuster maken.

---

### Implementatieplan

#### Stap 1: Fix `check-subscription` edge function
- Email normaliseren naar lowercase vóór Stripe lookup (regel 230): `email.toLowerCase()`
- `PRODUCT_TO_TIER` mapping updaten met alle 8 huidige product-ID's:
  - Monthly: `prod_Tso8ivbCXZTimr` (Starter), `prod_Tso8mbwkMJr1Qv` (Team), `prod_Tso8lHZKC8JlUG` (Professional), `prod_Tso8dsZo9jLtRA` (Enterprise)
  - Yearly: `prod_Tsok0UMma8tIOk` (Starter), `prod_Tsokwiwkgm77ug` (Team), `prod_TsokU6Sme4lk2P` (Professional), `prod_Tsok0CfQYAx82e` (Enterprise)

#### Stap 2: Fix `create-checkout` edge function
- Email normaliseren naar lowercase vóór Stripe customer lookup/creatie (regel 147)

#### Stap 3: Fix `customer-portal` edge function
- Zelfde email lowercase normalisatie toevoegen

#### Stap 4: Driver API-status herlaadbaar maken
- In `DriverApp.tsx`: een retry/herlaad-knop toevoegen op het `NoApiConnectionScreen` en error-scherm
- Config ophalen in een `useCallback` zodat het opnieuw kan worden aangeroepen
- Optioneel: een "Pull to refresh" of herlaadknop in het `DriverDashboard` zelf

### Technische details

Bestanden die gewijzigd worden:
1. `supabase/functions/check-subscription/index.ts` — email lowercase + PRODUCT_TO_TIER update
2. `supabase/functions/create-checkout/index.ts` — email lowercase
3. `supabase/functions/customer-portal/index.ts` — email lowercase
4. `src/pages/DriverApp.tsx` — retry mechanisme voor config laden
5. `src/components/driver/NoApiConnectionScreen.tsx` — herlaadknop callback prop

