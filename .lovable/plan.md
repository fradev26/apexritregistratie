# Plan- wijzigen & annuleren tijdens onboarding

## Probleem
Zodra een klant in stap 2 van de onboarding zijn abonnement activeert, toont `SubscriptionTab` enkel een read-only kaart ("Abonnement actief"). Er is geen UI om het plan te wijzigen of te annuleren — enkel de admin RPC `admin_cancel_manual_subscription` bestaat. De backend RPC `activate_manual_subscription` ondersteunt al plan-wissels (cancelt bestaande sub en maakt nieuwe), dus enkel UI + een self-service cancel-RPC ontbreken.

## Wat ik bouw

### 1. Backend — nieuwe RPC `cancel_my_subscription`
- Security-definer functie die de actieve subscription van het opgegeven bedrijf op `status = 'cancelled'` zet en `cancelled_at` / `cancelled_reason = 'user_self_cancel'` invult.
- Authorisatiecheck: caller moet manager-rol hebben op dat `company_id` (zelfde check als `activate_manual_subscription`).
- Schrijft een rij in `manual_subscription_audit` met `action = 'cancel'`.
- Stuurt `companies.subscription_source` terug naar `'none'` en `plan_selected_at = NULL` zodat de onboarding-progress stap 2 terug "incomplete" wordt — dan toont het scherm opnieuw de plan-selector.

### 2. Frontend — `SubscriptionTab.tsx`
Twee nieuwe knoppen onderaan de "Abonnement actief"-kaart (verborgen voor interne accounts):

- **"Plan wijzigen"** — zet een lokale `isEditingPlan` state op `true` en rendert dezelfde plan-selector + activatie-flow die nu enkel bij nieuwe klanten zichtbaar is. Bij bevestigen wordt de bestaande `activate_manual_subscription` RPC opnieuw aangeroepen; die handelt de vervanging af. Daarna `checkSubscription()` + toast en terug naar de actief-weergave.
- **"Abonnement annuleren"** — opent een `AlertDialog` bevestiging. Op bevestiging roept `cancel_my_subscription` aan, toast, `checkSubscription()`, en `onPlanReset?.()` zodat onboarding-progress vernieuwt. UI valt terug naar de plan-keuze.

Beide knoppen krijgen passende vertalingen (`nl.json`, `en.json`, `fr.json`) onder `manager.subscription.changePlan`, `manager.subscription.cancelSubscription`, `manager.subscription.cancelConfirmTitle`, `manager.subscription.cancelConfirmBody`.

### 3. Geen scope-creep
- Geen wijziging aan facturatie, e-mails of admin-flow.
- Geen prijsberekening of pro-rata logica (manuele facturatie blijft zoals besproken in eerdere memory).
- Cron `billing-notifications-cron` blijft ongewijzigd — hij filtert al op `status = 'active'`, dus gecancelde subs triggeren geen reminders.

## Bestanden
- **Migratie (nieuw):** `cancel_my_subscription` RPC + GRANT execute aan `authenticated`.
- **Edit:** `src/components/manager/tabs/SubscriptionTab.tsx` — `isEditingPlan` state, twee actieknoppen, bevestigingsdialog, hergebruik van bestaande activatie-handler.
- **Edit:** `src/i18n/locales/{nl,en,fr}.json` — nieuwe sleutels.
