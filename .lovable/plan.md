
# Deel 1 — Overzicht: hoe de Chiron-API integratie werkt

## 1. Componenten

```text
Driver App (PWA)                        Manager Dashboard
   |                                       |
   | trip start/stop + completion-modal    | onboarding · API-tab · testfase
   v                                       v
+---------------------+              +--------------------------+
| chiron-proxy        | <----------- | chiron-test-batch        |
| (live taxiritten)   |              | chiron-test-ride         |
+---------------------+              | validate-api-credentials |
   |        |                        +--------------------------+
   |        |                                |
   |        v                                v
   |   shared/chiron-payload.ts (builders + validator + response-parser)
   |   shared/chiron-oauth.ts   (Client Credentials + RS256 JWT-assertion + token cache)
   |   shared/chiron-error-codes.ts (CH11xx/CH12xx → NL)
   v
Chiron Vlaanderen API   (acceptatie:  mow-acc.api.vlaanderen.be / productie: mow.api.vlaanderen.be)
   ^
   |
   +-- response { message, fouten[] }  → success ALLEEN als HTTP 2xx EN fouten[].length === 0
```

## 2. Data-flow per rit (live)

1. Driver drukt **START** → DB-insert in `rides` (status=`vertrek`, GPS+tijdstip).
2. `chiron-proxy` bouwt `vertrek`-payload → OAuth-token op (cached per `companyId+env+method`) → POST.
3. Driver drukt **STOP** → `TripCompletionModal` vraagt `afstand_km` + `kostprijs_eur` (+ optioneel contract/subregistratie).
4. `rides`-row wordt geüpdatet (trigger `validate_ride_chiron_rules` blokkeert contract⊕subregistratie en eist contract bij €0).
5. `chiron-proxy` bouwt `aankomst`-payload met DB-data, fallback naar payload-velden voor offline-sync.
6. Pre-submit `validateChironPayload` controleert: ISO-UTC, geo-range, decimal precision, contract/subregistratie exclusie, contract bij €0.
7. POST → `parseChironResponse` checkt `fouten[]`. Bij fout → `rides.is_error = true`, `manager_note = "Chiron afgewezen: …"`.

## 3. Testfase (verplicht voor productie-toegang)

- 5 ritten = 10 berichten (5× vertrek + 5× aankomst).
- `chiron-test-batch` doet alles in één call → schrijft `chiron_test_rides` rows met `success`, `error_codes[]`, `chiron_response`.
- `useChironTestPhase` telt **unieke** `(ritnummer, status)` succesvolle berichten via een `Set`.
- Bij 10/10 → manager kan switchen naar productie via `ProductionCredentialsForm` (Client Credentials of JWT RS256 met PEM + `kid`).

## 4. Authenticatie

- **Client Credentials**: `Basic base64(client_id:secret)` + `grant_type=client_credentials`.
- **JWT Assertion (RS256)**: header `{kid,alg:RS256,typ:JWT}`, payload `{sub,iss,aud,jti,iat,exp≤iat+20m}`, body `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer`.
- Geheimen versleuteld opgeslagen in `company_api_credentials` (AES-256-GCM via `encrypt-credentials`).
- Tokens gecached in-memory in elke edge function-instance.

## 5. Wat de huidige admin-pagina toont (`MonitoringTab` → `ApiInsightsTab`)

Beperkt: 4 KPI's, 100 laatste ritten globaal, 50 mislukte testritten met JSON-dump. **Niet per klant filterbaar, geen acties, geen logboek per rit, geen retry, geen credential-overzicht.**

---

# Deel 2 — Plan: nieuw "API Compliance & Toezicht" centrum

## Doel

Eén pagina waar admin kan:
1. Per klant zien hoe de API ervoor staat (env, testfase, foutratio, laatste 24u).
2. Inzoomen op één klant: credentials inzien/aanpassen, testfase resetten, ruwe Chiron-responses doorzoeken.
3. Een **doorzoekbaar foutlogboek** raadplegen (ritten + testritten gecombineerd, gefilterd op CH-code/bedrijf/datum).
4. Ingrijpen: rit als 'opgelost' markeren, testfase resetten, credentials deactiveren, retry forceren.

## Schermstructuur

```text
Admin → Monitoring → "API Compliance" (vervangt huidige "API Insights")
├── KPI-strip       (vandaag · 7d · openstaande fouten · klanten met fouten)
├── Tabs:
│   ├── Klanten     (overzichtstabel — primaire view)
│   ├── Foutlogboek (alle Chiron-fouten doorzoekbaar/filterbaar)
│   └── Testritten  (ruwe testrit-historiek, ook geslaagde)
└── Detail-drawer   (opent rechts bij klant-klik)
```

### Tab "Klanten" — kerntabel

Kolommen per bedrijf met Chiron-credentials:

| Bedrijf | Env | Auth | Testfase | Ritten 24u | Fouten 7d | Laatste fout | Acties |
|---|---|---|---|---|---|---|---|
| Taxi ABC | Prod | JWT | 10/10 ✅ | 42 | 2 | CH1108 (3u geleden) | [Detail] [Reset] |

Filters: zoeken op naam/KBO, env (test/prod), "alleen met fouten 7d", "testfase incompleet".

### Detail-drawer (klant)

Vier secties in één paneel (rechts uitschuivend):

1. **Credentials**
   - Env, auth_method, client_id (gemaskeerd, copy), `jwt_kid`, laatste update.
   - Acties: deactiveren (`is_active=false`), reset testfase, "Open in onboarding-preview" (bestaande `AdminCompanyOnboardingView`).
   - Knop **"Test verbinding"** → roept `validate-api-credentials` aan en toont resultaat.

2. **Testfase-status**
   - Hergebruikt `ChironTestPhaseSection` (al uitgebreid met `error_codes`).
   - Toont **unieke** `(ritnummer,status)`-progress (zelfde logica als `useChironTestPhase`, nu ook in `useAdminChironTestPhase`).

3. **Recente ritten** (laatste 50 voor deze klant)
   - Tabel met ritnummer, chauffeur, status-badge, CH-codes, `manager_note`.
   - Klik → JSON-detail van laatste Chiron-response.
   - Acties per rij: "Markeer opgelost" (`is_error=false`, `manager_note` clear).

4. **Foutlogboek (klant-scope)**
   - Aggregaat per CH-code: hoe vaak voorkomt CH1108 deze maand bij dit bedrijf?
   - Snelle drill-down naar betrokken ritten.

### Tab "Foutlogboek" — globaal

Doorzoekbare unified view (UNION over `rides` met `is_error` én `chiron_test_rides` met `success=false`).

Kolommen: tijd, bedrijf, bron (live/test), ritnummer, CH-codes (badges), foutboodschap (NL via `chiron-error-codes.ts`), expand → ruwe response.

Filters:
- Datumbereik (preset: 24u/7d/30d/custom).
- Bedrijf (combobox).
- CH-code (multi-select uit `CHIRON_ERROR_CODES`).
- Bron: live ritten / testritten / beide.
- Vrij zoekveld op ritnummer.

Per rij actie: "Open klantdetail" → drawer.

### Tab "Testritten"

Volledige historiek (ook geslaagde, niet enkel mislukte zoals nu): bedrijf-filter, status-filter, tijdlijn-weergave per ritnummer (vertrek → aankomst koppeling visueel).

## Backend-wijzigingen (klein)

Geen schema-migratie nodig. Wel één nieuwe **read-only RPC** `get_admin_api_overview()` (security definer, `platform_admin`-check) die per company aggregaten teruggeeft:

```sql
RETURN TABLE (
  company_id uuid, company_name text, kbo text,
  environment text, auth_method text,
  test_total int, test_success_unique int, test_completed_at timestamptz,
  rides_24h int, errors_7d int,
  last_error_at timestamptz, last_error_codes text[]
);
```

Reden: vermijdt N+1 queries vanuit de admin-tab.

Eén nieuwe edge-action: in `validate-api-credentials` accepteren we al `companyId` — we voegen een admin-bypass toe (`platform_admin` mag andermans creds testen zonder ze te decrypten op de client).

## Frontend-bestanden

| Status | Bestand |
|---|---|
| **Nieuw** | `src/components/admin/tabs/api-compliance/ApiComplianceTab.tsx` (root, vervangt `ApiInsightsTab`) |
| **Nieuw** | `src/components/admin/tabs/api-compliance/CompaniesOverviewTable.tsx` |
| **Nieuw** | `src/components/admin/tabs/api-compliance/CompanyApiDrawer.tsx` |
| **Nieuw** | `src/components/admin/tabs/api-compliance/ErrorLogTable.tsx` |
| **Nieuw** | `src/components/admin/tabs/api-compliance/TestRidesTable.tsx` |
| **Nieuw** | `src/hooks/useAdminApiOverview.ts` (RPC + react-query) |
| **Nieuw** | `src/hooks/useAdminChironErrorLog.ts` (filters + paginatie) |
| **Edit** | `src/components/admin/tabs/MonitoringTab.tsx` — vervang `<ApiInsightsTab />` door `<ApiComplianceTab />`, hernoem tab-label naar "API Compliance". |
| **Edit** | `src/hooks/useAdminChironTestPhase.ts` — voeg unique-counting toe (zelfde logica als manager-side hook). |
| **Behoud** | `ApiInsightsTab.tsx` blijft een tijdje als `_legacy/` voor referentie, dan verwijderen. |

## Migratie-volgorde (uitvoeringsstappen)

1. Migratie: nieuwe RPC `get_admin_api_overview()`.
2. Hooks: `useAdminApiOverview`, `useAdminChironErrorLog`.
3. Component-skelet `ApiComplianceTab` met 3 tabs (Klanten/Foutlogboek/Testritten).
4. `CompaniesOverviewTable` + `CompanyApiDrawer` (hergebruikt `ChironTestPhaseSection`).
5. `ErrorLogTable` met filters + CH-code-badges + JSON-expand.
6. `TestRidesTable` (vereenvoudigde versie van bestaande tabel).
7. `MonitoringTab` koppelt nieuwe component, oude `ApiInsightsTab` verwijderen.
8. Testen: admin-account met 1 klant met fouten → drawer + filters + acties.

## Aannames

- "Test verbinding" via `validate-api-credentials` is acceptabel (geen aparte ping-endpoint nodig — Chiron heeft `/chiron/hello` maar OAuth-validatie is voldoende bewijs).
- We tonen **geen** ontsleutelde `client_secret`/`jwt_private_key` in de UI — enkel masking + "vervangen" via de bestaande encryptie-flow.
- Geen realtime-subscriptions: 30s react-query-refetch volstaat voor admin-monitoring.
- "Markeer opgelost" hergebruikt bestaande `is_error`-toggle (geen nieuw veld).
