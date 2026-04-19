

## Aanpassing: Sync met bestaande onboarding-reminders + skip voor actieve API

### Wat verandert er t.o.v. de vorige plan

De gebruiker wil **één geconsolideerde reminder-flow** in plaats van twee aparte cron jobs (`send-onboarding-reminders` + nieuwe `send-api-setup-reminders`). En klanten met `api_status='full'` mogen geen enkele reminder krijgen.

### Nieuwe architectuur: één gecombineerde reminder-flow

**Refactor `send-onboarding-reminders` → `send-customer-reminders`** (of houd dezelfde naam, breid uit). Deze ene cron job stuurt — afhankelijk van wat ontbreekt — de juiste reminder:

| Situatie bij klant | Welke reminder | Template |
|---|---|---|
| Onboarding stap 1-3 niet voltooid | Onboarding-reminder (bestaand) | `onboarding-reminder` |
| Onboarding voltooid + `api_status` ≠ `full` | API-help reminder (nieuw) | `api-setup-help` |
| `api_status = 'full'` | **Geen reminder** | — |

### Synced timing (zelfde schema voor beide types)

Eén `reminder_stage` veld op `companies` (smallint, default 0):
- **Stage 1** = 24u na `created_at`
- **Stage 2** = 3 dagen na `created_at`
- **Stage 3** = 7 dagen na `created_at`

Op elke cron-run: bepaal de huidige doel-stage op basis van leeftijd, en als `reminder_stage < doel-stage` én er is iets te melden → stuur de juiste mail en hoog stage op.

**Belangrijk:** Eén stage-teller voor alle reminders — geen overlap, geen dubbele mails. Als een klant op dag 3 onboarding afrondt maar nog geen API heeft, krijgt hij op dag 7 de API-mail (stage 3), niet opnieuw stage 1.

### DB-wijzigingen (migratie)

```sql
ALTER TABLE companies 
  ADD COLUMN reminder_stage smallint NOT NULL DEFAULT 0,
  ADD COLUMN reminder_last_sent_at timestamptz;

-- Backfill: bestaande companies met onboarding_reminder_sent_at krijgen stage 1
UPDATE companies SET reminder_stage = 1, reminder_last_sent_at = onboarding_reminder_sent_at
WHERE onboarding_reminder_sent_at IS NOT NULL;
```

Het oude `onboarding_reminder_sent_at` veld blijft staan (voor audit/historie) maar wordt niet meer geschreven.

### Hard-skip voor `api_status='full'`

In de cron-query filteren we direct via een join + subquery:
- Bedrijf wordt overgeslagen als er een `company_api_credentials` rij bestaat met `is_active=true`, `provider='chiron'`, `environment='production'`, `test_phase_completed_at IS NOT NULL`, EN `(SELECT count(*) FROM rides WHERE company_id = c.id) > 0`.

Per-bedrijf check ook in-code als safety net (race-condition tussen query en send).

### Bestanden

1. **Migratie**: nieuwe kolommen `reminder_stage` + `reminder_last_sent_at` op `companies` + backfill.
2. **Template** (nieuw): `supabase/functions/_shared/transactional-email-templates/api-setup-help.tsx` — exacte body uit user-spec, CTA "Plan installatie" → `mailto:support@frades.be`, secundair "Naar dashboard" → `/manager`.
3. **Registry update**: voeg `api-setup-help` toe aan `_shared/transactional-email-templates/registry.ts`.
4. **Edge function refactor**: `supabase/functions/send-onboarding-reminders/index.ts` wordt uitgebreid:
   - Hernoem variabelen waar nodig (interne logica)
   - Per company: bepaal `target_stage` op basis van leeftijd, skip als `reminder_stage >= target_stage`
   - Bepaal: ontbreekt onboarding? → `templateName='onboarding-reminder'`. Anders: check `api_status` → indien niet `full`, `templateName='api-setup-help'`. Anders skip.
   - Idempotency-key: `reminder-{company_id}-stage{N}`
   - Update `reminder_stage` na succes
5. **Bestaande cron** (dagelijkse job naar `send-onboarding-reminders`) blijft draaien — geen wijziging nodig aan schedule.

### Validatie

- Bedrijf 25u oud, onboarding incompleet → onboarding-mail (stage 1)
- Bedrijf 4 dagen oud, onboarding voltooid, geen API → API-help mail (stage 2)
- Bedrijf 8 dagen oud, API in test-environment (`partial`) → laatste API-help mail (stage 3)
- Bedrijf met `api_status='full'` → komt niet door query-filter, geen mail
- 2× zelfde dag triggeren → tweede run skipped (stage al opgehoogd)
- Bedrijf activeert API tussen stage 1 en 2 → krijgt geen verdere mails

### Wat ik NIET doe

- Geen aparte tweede cron job aanmaken — alles via bestaande `send-onboarding-reminders` schedule
- Geen wijziging aan `onboarding_reminder_sent_at` semantiek (blijft als historische marker)
- Geen open/click tracking (buiten scope)

