
## Doel

Het SEPA-mandaatnummer (mandate reference) wordt **de enige bron van waarheid** in heel APEX: één canonieke `mandate_reference` per klant, configureerbaar via instellingen (bv. prefix `FRADES-2026`), nooit overschreven, en verplicht gevalideerd vóór elke externe SEPA-call (Billit, etc.).

## Huidige situatie (kort)

- `sepa_mandates.mandate_reference` is `UNIQUE NOT NULL`, één actief mandaat per `company_id` (partial unique index).
- `create-sepa-mandate` genereert `APEX-<uuid8>-<timestamp>` — onleesbaar, niet brand-specifiek, niet door manager te beheren.
- `buildBillitOrderManual` zet `MandateReference: mandate.mandate_reference` (oké), maar valideert niet of het non-empty is.
- `send-manual-invoice-to-billit` heeft al een gate, maar de foutboodschap is `SEPA-mandaat ontbreekt` (niet de gevraagde uniforme melding).

## Wijzigingen

### 1. Database (migratie)

**`companies` uitbreiden** met door de manager te configureren prefix + monotone teller:
- `sepa_mandate_ref_prefix TEXT` — gevalideerd via CHECK: `^[A-Z0-9]([A-Z0-9-]{0,26})$` (max 27 chars zodat `-NNNNNN` = 7 extra past binnen de SEPA-limiet van 35).
- `sepa_mandate_ref_counter INTEGER NOT NULL DEFAULT 0`.

**Nieuwe function** `public.generate_sepa_mandate_reference(p_company_id uuid) RETURNS text`:
- `SECURITY DEFINER`, `search_path=public`.
- `SELECT ... FOR UPDATE` op `companies`; faalt met `prefix_not_configured` als prefix leeg.
- Increment counter, formatteer als `PREFIX-NNNNNN` (6 cijfers, zero-padded).
- Re-valideer max 35 chars + `^[A-Z0-9-]+$` voor we teruggeven.
- Wordt door edge functions met service-role aangeroepen — geen client toegang nodig.

**Trigger** `trg_sepa_mandate_reference_immutable` op `sepa_mandates`:
- BEFORE UPDATE: als `OLD.mandate_reference IS NOT NULL AND NEW.mandate_reference <> OLD.mandate_reference` → `RAISE EXCEPTION 'mandate_reference is immutable'`.
- Garandeert dat geen enkele code het nummer kan overschrijven.

GRANT: `GRANT SELECT, UPDATE (sepa_mandate_ref_prefix) ON public.companies TO authenticated` (alleen prefix mag een manager wijzigen; counter blijft service-role only). Actuele update-policies op `companies` regelen dat dit alleen voor eigen company kan.

### 2. Shared helper `supabase/functions/_shared/sepa.ts` (nieuw)

```ts
export const SEPA_MISSING_CODE = 'SEPA_MANDATE_MISSING_OR_NOT_SYNCED';

export async function requireActiveMandate(admin, companyId): Promise<{
  id, mandate_reference, billit_mandate_id, iban, account_holder_name, status
}> { ... throw new SepaMandateMissingError() ... }
```

- Eén plek voor: lookup actief mandaat → null/inactief/missing ref → uniforme error.
- Validatie: `mandate_reference` non-empty, `length <= 35`, regex `/^[A-Z0-9-]+$/`. Anders → zelfde error met `reason: 'invalid_reference'` in logs.
- Helper `generateMandateReference(admin, companyId)` wrapt de RPC en zorgt voor één retry bij unique-violation race.

### 3. Edge function `create-sepa-mandate`

- Vervang `const mandateReference = 'APEX-...'` door `await generateMandateReference(admin, company_id)`.
- Bij `prefix_not_configured` → 409 met body `{ error: 'prefix_not_configured', hint: 'set companies.sepa_mandate_ref_prefix first' }`.
- Idempotentie ongewijzigd: bestaand actief mandaat → return zonder nieuwe reference.
- Billit-call onveranderd, behalve dat `MandateReference` nu de gegenereerde waarde gebruikt (al via `mandateReference` variabele).

### 4. Edge function `send-manual-invoice-to-billit`

- Vervang inline mandate-load door `requireActiveMandate(admin, companyId)` zodra `payment_method === 'sepa_direct_debit'`.
- Error mapping: vangt `SepaMandateMissingError` → schrijft `billit_status='blocked'`, `billit_last_error='SEPA mandate missing or not synced'`, en logt naar `billit_api_calls` met `error_codes:['SEPA_MANDATE_MISSING_OR_NOT_SYNCED']`. Update `mandate_gate_test.ts` voor nieuwe foutstring.
- Voor we payload bouwen: assert `mandate.mandate_reference` non-empty (defense-in-depth; helper doet het al).

### 5. `_shared/billit.ts` — `buildBillitOrderManual`

- Bij `mandate` aanwezig: `throw new Error('SEPA_MANDATE_MISSING_OR_NOT_SYNCED')` als `mandate.mandate_reference` leeg of `>35` chars. Zo kan nooit een payload zonder geldige reference uitgaan, ook niet als een nieuwe caller de helper omzeilt.
- `MandateID` blijft optioneel (Billit-side ID kan later synchroniseren), maar `MandateReference` is verplicht.

### 6. UI — `SepaMandateCard.tsx` + nieuwe `MandateReferenceSettings.tsx`

- Nieuwe sectie boven het mandaatformulier (zichtbaar als er nog géén actief mandaat is, of in een aparte read-only weergave als wel):
  - Input "Mandaatreferentie-prefix" met live validatie (regex, lengte ≤ 27, automatisch uppercase, spaties → `-`).
  - Voorbeeldweergave: `FRADES-2026-000001`.
  - Opslaan via `supabase.from('companies').update({ sepa_mandate_ref_prefix })`.
- Als mandaat al actief → prefix-input read-only met tooltip "Vergrendeld na activatie; vraag support om aanpassing."
- Activeer-knop disabled wanneer prefix leeg + duidelijke message.

### 7. i18n (NL/EN/FR)

Nieuwe keys onder `manager.sepaMandate.reference.*`:
- `prefixLabel`, `prefixHelp` (regels: A-Z 0-9 -, max 27), `prefixPlaceholder` ("FRADES-2026"),
- `referenceLockedHint`, `previewLabel`, `errors.prefixInvalid`, `errors.prefixRequired`,
- Globale foutmelding `errors.missingOrNotSynced` = "SEPA mandate missing or not synced".

### 8. Tests / validatie

- Nieuwe Deno test `supabase/functions/_shared/sepa_test.ts`:
  - `requireActiveMandate` → throws bij ontbrekend/revoked/empty reference.
  - `generateMandateReference` produceert `PREFIX-000001`, `PREFIX-000002`, voldoet aan regex+lengte.
- Update `send-manual-invoice-to-billit/mandate_gate_test.ts` voor de nieuwe error-string.
- Update `idempotency_test.ts`: bij retry blijft `mandate_reference` identiek, geen tweede mandaat in DB, geen tweede Billit `/v1/mandates` POST.
- Handmatige check via Frades-account: prefix `FRADES-2026` opslaan → mandaat activeren → reference = `FRADES-2026-000001`. Tweede revoke + create → `FRADES-2026-000002`. Onveranderd na invoice-retries.

### 9. Niet in scope

- Migreren van bestaande `APEX-…`-references naar nieuwe stijl (immutability-regel verbiedt dit standaard). Eventuele eenmalige herstel via admin-only SQL kan apart aangevraagd.
- Andere SEPA-aanbieders dan Billit (nog niet aanwezig).
- UI in admin-dashboard om prefix voor klant te overschrijven (optioneel later).

## Acceptatiecriteria

1. Manager kan in instellingen prefix `FRADES-2026` opslaan; UI weigert ongeldige tekens.
2. Eerste mandaatactivatie produceert `FRADES-2026-000001`, opgeslagen in `sepa_mandates`, doorgestuurd naar Billit als `MandateReference`.
3. Een rechtstreekse `UPDATE sepa_mandates SET mandate_reference=…` faalt met trigger-exception.
4. `send-manual-invoice-to-billit` zonder actief mandaat antwoordt met `billit_last_error="SEPA mandate missing or not synced"` en stuurt geen Billit-order.
5. Bij retry van invoice of mandaat-creatie: zelfde reference, geen duplicaten in `sepa_mandates` of Billit (audit log `billit_api_calls`).
6. `buildBillitOrderManual` gooit als `mandate.mandate_reference` ontbreekt — defensieve guard tegen toekomstige callers.
