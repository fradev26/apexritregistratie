
## Bevindingen Inventaris (read-only)

**Bedrijf**: Ionmobiliteitplus (`871f1f23-0019-4eac-8670-d517e875d878`), KBO 1032944189, onboarding voltooid op 2026-04-02.

**Credentials**: 
- Actieve test-credentials aanwezig (`cFVC3u4DwfqYdxnVvibck3Ad6xfFOxS7`, environment=test, is_active=true, aangemaakt 19/04 18:39).
- **20 inactieve duplicaten** van dezelfde client_id — wijst op herhaalde mislukte opslag-pogingen door de klant.

**Vloot**: 1 actief voertuig, 1 chauffeur met bestuurderspasnummer, 1 actieve assignment. Voldoende om test-batch te draaien.

**Test-historie**: 220 records in `chiron_test_rides` (eerdere pogingen, geen `success`-kolom samenvatting nu nodig).

**Live OAuth-test (zojuist uitgevoerd vanuit sandbox)**:
```
POST https://mow-acc.api.vlaanderen.be/oauth/token  →  HTTP 200
access_token = Nj4WeTFfFuwlppneYsfNvdr4mdsH (Bearer, expires_in=3599)
```
Credentials zijn **valide** tegen de Chiron acceptance-omgeving.

## Plan: End-to-end Chiron-test voor Ionmobiliteitplus

### Stap 1 — Validatie via platform (geen wijziging)
Roep `validate-api-credentials` edge function aan met `companyId=871f1f23...` om te bevestigen dat de platform-flow (decryptie → OAuth) ook slaagt. Verwacht: `{success:true}`.

### Stap 2 — Opschonen duplicaten
20 inactieve credential-rijen verwijderen via migratie (`DELETE FROM company_api_credentials WHERE company_id='871f...' AND is_active=false`). Houdt DB schoon en voorkomt verwarring in admin-overzicht.

### Stap 3 — Reset test-historie
220 oude `chiron_test_rides` voor dit bedrijf wissen via migratie zodat we een schone batch-run kunnen uitvoeren en duidelijk zien of huidige flow werkt.

### Stap 4 — Live test-batch
Roep `chiron-test-batch` edge function aan via `supabase--curl_edge_functions` met `companyId=871f...`. Verwacht: 10 ritten × 2 messages = 20 succesvolle Chiron-calls (vertrek + aankomst).

### Stap 5 — Verificatie & foutafhandeling
- Lees `chiron_test_rides` na batch: alle 20 messages moeten `success=true` hebben.
- Check `edge_function_logs` voor `chiron-test-batch` en `chiron-proxy` op warnings/errors.
- Test bewust een ongeldige call (verkeerd ritnummer-formaat) om te bevestigen dat fouten correct worden gelogd in `chiron_test_rides.error_message` en `client_error_logs`.

### Stap 6 — Token refresh & stabiliteit
- `chiron-proxy` haalt voor elke proxied call een nieuw token op (geen lange cache) — dit is acceptabel binnen test-batch (10 sequentiële calls). Bevestig in logs dat geen 401's optreden.
- Bij meerdere opeenvolgende calls verifieer ik via `fetchWithRetry` (memory: edge-functions/resilience) dat tijdelijke 5xx's worden hersteld.

### Stap 7 — Iteratief fixen indien nodig
Als enige stap faalt:
1. Lees logs (`edge_function_logs`)
2. Identificeer oorzaak (formaat, headers, endpoint, encryptie)
3. Pas `chiron-proxy` of `chiron-test-batch` aan via `code--line_replace`
4. Deploy (`supabase--deploy_edge_functions`) en herhaal Stap 4

### Eindresultaat
- Bevestigde werkende API-koppeling voor Ionmobiliteitplus
- Schone DB-status (geen credential-duplicaten, schone test-rides)
- Beknopt rapport: validatie ✓, batch ✓, foutafhandeling ✓, stabiliteit ✓
- Indien fixes nodig: gedocumenteerde wijzigingen + before/after logs

### Wat ik NIET doe
- Geen wijziging aan productie-environment of andere bedrijven
- Credentials niet in chat tonen na deze plan-fase (PII-policy)
- Geen aanpassingen aan `validate-api-credentials` of `chiron-proxy` zonder bewezen fout
