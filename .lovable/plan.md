# Interne facturatie-meldingen

Twee automatische e-mails naar `noreply@apextracker.be` zodat je weet wanneer je manueel een factuur moet opmaken.

## Triggers

**1. Testperiode afgelopen** — 7 dagen na `subscriptions.started_at` (= moment dat de manager in onboarding-stap 2 zijn abonnement koos). Mail wordt één keer per abonnement verstuurd.

**2. Factuur 1 maand oud** — voor elke `manual_invoices` met `billing_cycle = 'monthly'`, status `to_send` of `sent` (dus niet `paid`/`cancelled`), waarvan `created_at` ≥ 1 maand geleden is. Mail wordt één keer per factuur verstuurd.

Beide negeren `companies.is_internal = true` (Frades interne accounts) en `subscriptions.status != 'active'`.

## Wat ontvang je

Korte mail met:
- Bedrijfsnaam + KBO
- Gekozen plan + voertuigaantal + cyclus
- Abonnement-startdatum (mail 1) of factuurnummer + periode (mail 2)
- Knop "Open admin dashboard" naar de juiste klant

## Technische uitvoering

### 1. Schemawijzigingen (1 migratie)
- `subscriptions.trial_notification_sent_at TIMESTAMPTZ NULL` — vlag om dubbele trial-mails te voorkomen.
- `manual_invoices.reminder_sent_at TIMESTAMPTZ NULL` — idem voor factuur-herinnering.

### 2. Twee nieuwe React-Email templates
In `supabase/functions/_shared/transactional-email-templates/`:
- `billing-trial-ended.tsx` — "Testperiode van {company} is afgelopen, maak factuur op"
- `billing-invoice-reminder.tsx` — "Factuur {invoice_number} voor {company} is 1 maand oud"

Beide geregistreerd in `registry.ts`.

### 3. Nieuwe edge function `billing-notifications-cron`
Loopt periodiek, doet twee queries en stuurt per match een `send-transactional-email` invocation met idempotency-key `trial-ended-{subscription_id}` resp. `invoice-reminder-{invoice_id}`. Zet daarna de bijbehorende `*_sent_at` kolom.

### 4. pg_cron job
Dagelijks om 08:00 Europe/Brussels — roept bovenstaande functie aan via `net.http_post` (insert via supabase-insert, niet migratie, want bevat project-URL + anon key).

## Wat verandert er NIET
- Bestaande Stripe-flow, manual_invoices UI, onboarding, manager dashboard.
- Geen wijzigingen aan klant-zichtbare mails.
- Geen nieuwe rollen of RLS-aanpassingen.
