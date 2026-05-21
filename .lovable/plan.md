## Probleem

`check-subscription` kijkt alleen naar Stripe + `is_internal`. Een door admin handmatig toegekend abonnement (`subscription_source = 'manual'` met `manual_*` velden op `companies`) wordt nergens gelezen → onboarding toont "Geen actief abonnement" of een misleidende state. Daarnaast houdt `useSubscription` geen rekening met bron, einddatum of expiratie van manual subs.

## Aanpak: één bron van waarheid

### 1. DB resolver `get_effective_subscription(p_company_id)` (SECURITY DEFINER)

Returnt JSON:
```json
{
  "subscribed": bool,
  "source": "stripe" | "manual" | "internal" | "none",
  "status": "active" | "trialing" | "expired" | "pending" | "canceled" | null,
  "tier_name": string | null,
  "vehicle_count": int | null,
  "ends_at": timestamptz | null,
  "cancel_at_period_end": bool,
  "granted_by": uuid | null,
  "reason": string | null
}
```

Logica:
- `is_internal = true` → `internal / active / unlimited`.
- `subscription_source = 'manual'`:
  - `manual_ends_at IS NULL OR manual_ends_at > now()` én `manual_status = 'active'` → `manual / active` met `ends_at`.
  - `manual_ends_at <= now()` → `manual / expired` (subscribed=false).
  - Anders → status overgenomen van `manual_status`.
- `subscription_source = 'stripe'` → val terug op kolommen `subscription_status`, `current_period_end`, `cancel_at_period_end`, `billing_*` (al gevuld door bestaande Stripe sync). Geen Stripe call vanuit DB.
- Anders → `none`.

### 2. Edge function `check-subscription` uitbreiden

Vóór de Stripe lookup eerst `get_effective_subscription` aanroepen voor de resolved company.
- Als `source = 'manual'` of `'internal'` → direct respons teruggeven met velden `subscribed`, `source`, `status`, `tier_name`, `vehicle_count`, `subscription_end` (= `ends_at`), `cancel_at_period_end`, `granted_by`, `reason`.
- Als `source = 'stripe'` of `'none'` → bestaande Stripe pad uitvoeren, maar response uitbreiden met `source: 'stripe'` (of `'none'`) zodat de frontend altijd weet welke bron actief is.
- Extra defensie: als zowel manual actief is én Stripe een actieve sub heeft → manual wint, maar zet `conflict: true` zodat UI een waarschuwing kan tonen.

### 3. Frontend hook `useSubscription`

Velden uitbreiden:
- `source: 'stripe' | 'manual' | 'internal' | 'none'`
- `status: string | null`
- `endsAt: string | null` (vervangt/aanvult `subscriptionEnd`)
- `cancelAtPeriodEnd: boolean`
- `conflict: boolean`

Stale state vermijden:
- Bij mount én bij `window focus` altijd `check-subscription` herhalen (al gedeeltelijk gedaan).
- Na terugkeer van Stripe checkout (`startPolling`) ongewijzigd.

### 4. `useOnboardingProgress` aanpassen

`step2Complete = subscriptionData?.subscribed === true` (dekt nu ook manual+internal). Drop de aparte `is_internal` check (zit in resolver). `expired` manual → `subscribed=false` → stap valt automatisch terug naar incompleet.

### 5. SubscriptionTab UI

Nieuwe presentatielogica op basis van `source` + `status`:

| Source   | Status    | Render                                                                 |
|----------|-----------|------------------------------------------------------------------------|
| internal | active    | Bestaande "Internal Account" card                                      |
| manual   | active    | Nieuwe **ManualSubscriptionCard**: badge "Admin toegekend abonnement", plan, voertuigen, einddatum (indien aanwezig), reden (optioneel). Geen "Manage subscription" knop. CTA: "Contacteer admin". |
| manual   | expired   | Banner "Uw handmatige abonnement is verlopen op {datum}" + CTA "Contacteer admin" of "Start abonnement". `subscribed=false` → stap incompleet, plan selector zichtbaar. |
| stripe   | trialing  | Bestaande trial card + badge "Stripe abonnement"                       |
| stripe   | active    | Bestaande active card + badge "Stripe abonnement" + indien `cancel_at_period_end` waarschuwing met einddatum |
| none     | -         | Bestaande plan selector + duidelijke "Geen actief abonnement" header   |

Iedere card krijgt een **bron-badge** (`Stripe abonnement` / `Admin toegekend abonnement` / `Internaal account`) en een **status-badge** (`Actief`, `Proefperiode`, `Verlopen`, `Geannuleerd na periode`).

Conflict-edge case: als `conflict=true` → toon `Alert` boven de cards: "Er is zowel een handmatig als een Stripe abonnement actief. Manual heeft voorrang. Contacteer support."

### 6. Blokkeren dubbel abonnement

In `create-checkout` edge function: vóór sessie aanmaken `get_effective_subscription` checken. Als `source = 'manual'` en `status = 'active'` → 409 met code `MANUAL_SUBSCRIPTION_ACTIVE`. `SubscriptionTab` toont die error als toast + inline warning.

### 7. i18n

Nieuwe keys in NL/EN/FR onder `manager.subscription.*`:
- `sourceStripe`, `sourceManual`, `sourceInternal`
- `statusActive`, `statusTrialing`, `statusExpired`, `statusCanceledAtPeriodEnd`, `statusPending`
- `manualGrantedTitle`, `manualGrantedDescription`, `manualEndsAt`, `manualExpiredTitle`, `manualExpiredDescription`
- `noActiveSubscription`, `contactAdmin`, `conflictWarning`
- `cancelAtPeriodEndWarning` (met datum-interpolatie)

## Bestanden

**Nieuw**
- `supabase/migrations/<ts>_get_effective_subscription.sql` — RPC functie

**Aangepast**
- `supabase/functions/check-subscription/index.ts` — resolver-first, source toevoegen
- `supabase/functions/create-checkout/index.ts` — blok dubbel manual abonnement
- `src/hooks/useSubscription.ts` — extra velden
- `src/hooks/useOnboardingProgress.ts` — vereenvoudig step2 check
- `src/components/manager/tabs/SubscriptionTab.tsx` — nieuwe presentatie + Manual/Expired/Conflict cards + source/status badges
- `src/i18n/locales/{nl,en,fr}.json` — keys

## Out of scope
- Realtime push (Supabase Realtime) op `companies` voor live updates — focus en cancel-handler dekt 95%.
- Migratie van bestaande Stripe-velden naar resolver (blijft Stripe-API sync via `stripe-webhook`/`check-subscription`).
- Email-notificatie bij verlopen manual subscription.

## Acceptatie
- Manual abonnement toegekend door admin → onboarding stap "Abonnement" wordt direct groen met badge "Admin toegekend abonnement" + einddatum.
- Manual `ends_at` overschreden → stap valt terug naar incompleet met "Verlopen" state.
- Stripe checkout terwijl manual actief → 409 toast + geen dubbele sessie.
- `cancel_at_period_end` Stripe sub → "Loopt af op {datum}"-badge zichtbaar.
- Onboarding leest altijd vers van backend (focus + mount) — geen stale state.
