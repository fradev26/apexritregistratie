## Probleem
De UI toont in de abonnementskaart dat de 7-daagse testperiode actief is, maar de bovenste onboarding-stap blijft op nummer 3 staan. In de database staat het bedrijf met `subscription_status = trialing`, `payment_status = ok`, `stripe_subscription_id` ingevuld en `trial_ends_at` ingevuld, maar `lifecycle_state` staat nog op `onboarding_free` en er is geen actieve rij in `subscriptions`. Daardoor ziet de abonnementspagina zelf “trial actief”, terwijl `useOnboardingProgress` stap 3 niet als voltooid markeert.

## Plan
1. **Onboarding-progress robuust maken**
   - Pas `src/hooks/useOnboardingProgress.ts` aan zodat stap 3 ook voltooid is bij een geldige Stripe-status:
     - `companies.subscription_status in ('active', 'trialing', 'past_due')`
     - en `stripe_subscription_id` aanwezig
   - Behoud bestaande checks op actieve `subscriptions`-rij, `lifecycle_state = active_paid_subscription` en interne accounts.

2. **Backend-sync corrigeren voor nieuwe betalingen**
   - Maak een migratie die `apply_stripe_subscription` corrigeert zodat `trialing` en `active` altijd `lifecycle_state = active_paid_subscription` zetten.
   - Maak de plan-match tolerant: Stripe gebruikt nu `billing_plan_name = 'APEX Starter'`, terwijl `pricing_plans.name = 'Starter'`; daardoor werd geen `subscriptions`-rij aangemaakt. De functie moet beide namen correct matchen.

3. **Bestaand getroffen bedrijf repareren**
   - Voer een gerichte data-update uit voor bedrijven met een actieve Stripe-status (`active`/`trialing`) en `stripe_subscription_id`, zodat hun `lifecycle_state` naar `active_paid_subscription` gaat.
   - Voor zover plan en voertuigcount beschikbaar zijn, maak/update ook de actieve rij in `subscriptions`.

4. **Frontend-refresh na Stripe redirect verbeteren**
   - In `src/components/manager/ManagerLayout.tsx`: na succesvolle verificatie eerst `refreshProgress()` uitvoeren en daarna naar `fleet` schakelen.
   - De abonnement-tab blijft zichtbaar/clickbaar zodat klanten later terug kunnen om het abonnement te wijzigen.

5. **Validatie**
   - Controleer na de wijziging dat het getroffen bedrijf `lifecycle_state = active_paid_subscription` heeft.
   - Controleer dat `useOnboardingProgress` stap 3 als compleet zal tonen bij `trialing`.
   - Controleer dat de UI-conditie voor het vinkje en de “Ga naar Voertuigen”-flow dezelfde bron gebruiken.