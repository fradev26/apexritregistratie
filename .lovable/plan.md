
Keuzes: **1A** (volledige Chiron testfase) + **2A** (nieuw "Frades BV Test" bedrijf) + **2B** (bestaand Frades account hergebruiken). Combinatie 2A+2B is tegenstrijdig, dus interpreteer ik als: kijk eerst of er al een Frades-bedrijf bestaat → zo ja, hergebruik; zo nee, maak een nieuwe "Frades BV Test" entiteit aan. Credentials staan al in DB (vorige antwoord).

## Plan: Volledige audit + live testfase met Frades BV

### Stap 1 — Inventaris (DB read-only)
Query de database om te bevestigen:
- Bestaat er al een `companies` rij voor Frades BV (KBO 0700.123.456 uit memory)?
- Heeft die al `company_api_credentials` met `provider='chiron'`, `is_active=true`?
- Zijn er een actief voertuig + chauffeur met `bestuurderspasnummer` (vereist voor `chiron-test-batch`)?
- Bestaat er een manager-login (`user_roles` met `company_manager` voor dat company_id)?

### Stap 2 — Code-audit Chiron stack (read-only)
Lees en review:
- `supabase/functions/chiron-proxy/index.ts` — license-plate stripping, LocalDateTime-format, fetchWithRetry, error handling, credential-decryptie
- `supabase/functions/chiron-test-batch/index.ts` — batch-logica, progress tracking, idempotentie
- `supabase/functions/chiron-test-ride/index.ts` — single-rit flow
- `supabase/functions/validate-api-credentials/index.ts` — OAuth-validatie (al deels gezien)
- `supabase/functions/_shared/crypto.ts` — AES-256-GCM encryptie/decryptie
- `src/lib/chironApi.ts` — client-side wrapper, offline queue
- `src/hooks/useChironTestPhase.ts` — UI state management

Audit-checklist: secrets-leakage, error-paths, retry-strategie, environment-switching (test↔prod), license-plate normalisatie, datetime-correctheid, idempotentie van retries.

### Stap 3 — Testaccount opzetten (afhankelijk van Stap 1)

**Scenario A — Frades bestaat al + heeft credentials + heeft voertuig/chauffeur:**
- Geen aanmaak nodig. Resetten van `chiron_test_rides` voor schone audit-run.

**Scenario B — Frades bestaat, maar mist data:**
- Insert ontbrekende `vehicles` (test-nummerplaat zoals `1-TST-001`)
- Insert ontbrekende `drivers` met `bestuurderspasnummer` (bv. `BP-FRADES-001`)
- Insert `assignments` om voertuig+chauffeur te koppelen
- Verifieer credentials via `validate-api-credentials` edge function

**Scenario C — Frades bestaat helemaal niet:**
- Migratie: insert `companies` (`name='Frades BV Test'`, `is_internal=true`, `kbo_number` uit memory, `status='active'`, `onboarding_step=4`)
- Vraag wachtwoord via `add_secret` voor manager-login (NIET in chat in plain-text)
- Edge function `create-manager-user` aanroepen om Auth-account + `user_roles` rij te maken
- Insert demo voertuig/chauffeur/assignment
- **Credentials kopiëren** uit bestaande Frades-installatie (al in DB volgens gebruiker) of via `add_secret` opvragen indien niet aanwezig

### Stap 4 — Live testfase draaien
- Aanroep `chiron-test-batch` edge function met `companyId` van het Frades testbedrijf via `supabase--curl_edge_functions`
- Wacht op resultaat (10 ritten × 2 messages = 20 succesvolle Chiron-calls verwacht)
- Lees `chiron_test_rides` tabel uit voor verificatie

### Stap 5 — Verificatie & rapport
- Check edge function logs voor errors/warnings
- Verifieer in DB: `successfulMessages >= 20` en `test_phase_completed_at` indien batch dat zet
- Controleer dat `chiron_correlation_id` is opgeslagen en `chiron_status` correct is gezet
- Lever auditrapport: bevindingen per laag (proxy/encryptie/retry/UI), met aanbevelingen

### Wat ik NIET ga doen
- Geen credentials in chat tonen (PII-policy)
- Geen wijzigingen aan productie-`environment` zonder expliciete bevestiging — testfase blijft op `test`
- Geen wijzigingen aan `chiron-proxy` of audit-targets tijdens de audit zelf (eerst lezen, dan rapporteren)

### Eindresultaat
1. Bevestiging dat Chiron-koppeling end-to-end werkt voor Frades BV in sandbox
2. Auditrapport met (a) sterke punten, (b) potentiële issues, (c) aanbevolen fixes
3. Werkend testaccount dat hergebruikt kan worden voor toekomstige regressies
