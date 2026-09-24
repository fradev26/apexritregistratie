## Doel
De Chiron-koppeling foutloos maken volgens Technische handleiding r3.0 + Foutenlijst r3.0 (REFERENTIE). Uitvoering gebeurt fase per fase: na elke fase krijg je een samenvatting (bestanden + migraties) en wacht ik op jouw akkoord. Met dit plan wordt nog niets gewijzigd.

## Wat ik in de huidige code heb vastgesteld (afwijkingen)
1. **chiron-test-ride / chiron-test-batch**: geen JWT- of rolcontrole (geen `getUser`, geen `has_role`). Iedereen met de functie-URL kan ze aanroepen.
2. **auto-close-stale-rides**: controleert alleen of er een `apikey`-header aanwezig is (de publieke anon-key). CORS laat `x-cron-secret` al toe, maar het wordt niet gecontroleerd. monitor-api-health heeft geen eigen secret-controle.
3. **chiron-proxy**: valt terug op test-credentials (r. 85-93) en daarna op de globale `CHIRON_CLIENT_ID/SECRET` met `environment:'test'` (r. 231-246). Echte ritten kunnen dus naar de acceptatieomgeving gaan.
4. **chiron-proxy** neemt `nummerplaatVoertuig`, `bestuurderspasnummer` en `kboNummerExploitant` van de client aan (zod r. 29-35), en contract/subregistratie ook (client wint van de database).
5. **crypto.ts `safeDecrypt`**: geeft bij een ontsleutelfout de versleutelde tekst terug. auto-close gebruikt ook nog `|| secret` als terugval.
6. **chiron-payload.ts**: contract staat in `rit.contract` en subregistratie in `rit.subregistratie`. Volgens de handleiding moeten ze onder `rit.taxibedrijf` staan. Vertrek stuurt geen kostprijs mee. De getallen worden afgerond met `Math.round`, waardoor `JSON.stringify` nullen achteraan laat vallen (50.8503 in plaats van 50.85030).
7. **Foutcodetabel** (_shared en de kopie in src/lib): klopt niet met de officiële lijst (CH1101, CH1107, CH1113, CH12xx, CH13xx en CH14xx hebben een andere betekenis). CH0101–0106, CH1000–1002, CH1100, CH1209–1211, CH1310–1313 en CH1404–1408 ontbreken. `classifyChironFout` gebruikt de niet-gedocumenteerde types Structureel/Authenticatie/Autorisatie. De test in `chiron-payload.test.ts` gebruikt het type "Inhoudelijk" voor CH1403. Dat type klopt, maar de test moet mee worden aangepast.
8. **chiron-oauth.ts**: geen time-out, JWT `exp = iat+1200`, alleen PKCS#8. De token-cache kan niet per bedrijf worden leeggemaakt.
9. **Offline wachtrij**: de sleutel is `${ritnummer}_${status}_${ts}` en de volgorde is die van `getAll()`, dus alfabetisch op sleutel. "aankomst" wordt daardoor vóór "vertrek" verstuurd. Dit bevestigt jouw vermoeden.
10. **auto-close-stale-rides**: gebruikt `?? 0` als terugval voor eindcoördinaten (r. 150-153) en afstand 0. Het verzint dus 0,0-coördinaten.
11. **Idempotentie** zit nu in chiron-proxy via de gecachte successen op `chiron_api_calls`.
12. **Nog te verifiëren** bij de start van fase 0 en 6, met een alleen-lezen query: de exacte pg_cron-jobdefinities (welke headers ze sturen) en de huidige RLS-policies op `chiron_api_calls`. Een migratie heeft al een policy "Drivers view own company chiron api calls" verwijderd. Chauffeurs hebben volgens jouw eis geen leesrecht meer nodig.

## Niet gedocumenteerd in REFERENTIE (ik bouw hier geen logica op zonder melding)
- Een annulatiestatus na vertrek (fase 4.2): er wordt niets verstuurd, en het gedrag komt in een centrale configuratie.
- Het formaat van contract-start/einddatum in Chiron: dit wordt alleen lokaal gecontroleerd (1.5, 4.3).
- Een Chiron-endpoint voor de "reservatie"-flow: de builder blijft bestaan, maar APEX verstuurt geen reservaties automatisch. Wil je die wel?
- De grens "binnen Europa" (1.5): de handleiding definieert geen polygon. Voorstel: een ruime bounding box (lng -31..45, lat 34..72), centraal instelbaar, zodat CH1408 wordt voorkomen.
- De tolerantie voor klokverschil: voorstel 2 minuten in de toekomst.
- De hello-test (T1) gebruikt alleen het acceptatie-endpoint uit §A.

## FASE 0 — Beveiliging
- Nieuwe gedeelde helper `_shared/auth.ts`: `requireCompanyAccess(req, companyId)` (JWT + company_manager van dat bedrijf of platform_admin → 401/403) en `requireCronSecret(req)` (`x-cron-secret` vergeleken met secret `CRON_SECRET` in constante tijd).
- chiron-test-ride en chiron-test-batch gebruiken `requireCompanyAccess`. Een onbevoegde krijgt nooit het ruwe antwoord van Chiron.
- auto-close-stale-rides en monitor-api-health gebruiken `requireCronSecret`. `CRON_SECRET` wordt aangemaakt als gegenereerd secret. De cron-jobs worden opnieuw ingepland met de header, waarbij de waarde uit Vault wordt gelezen (niet hardcoded in SQL).
- chiron-proxy: de terugval op test-credentials en globale secrets wordt verwijderd. Zonder actieve productie-credentials volgt `code: NO_PRODUCTION_CONNECTION`. `useCanStartRides` en de driver-app tonen dan `NoApiConnectionScreen`.
- `safeDecrypt` gooit bij een fout een `CredentialDecryptError`. Alle aanroepers (inclusief auto-close) verliezen hun `|| secret`-terugval.
- Tests (Deno): 401 zonder JWT, 403 bij een ander bedrijf, NO_PRODUCTION_CONNECTION met alleen test-credentials, decrypt-fout gooit, cron zonder of met fout secret → 401.

## FASE 1 — Payload
- `_shared/chiron-payload.ts` wordt de enige bron van waarheid:
  - Één functie `applyTaxibedrijfExtras(rit, {contract|subregistratie})` die contract in `rit.taxibedrijf.contract` en subregistratie in `rit.taxibedrijf.aanbieder.subregistratie` zet. Beide tegelijk geeft een fout.
  - Vertrek bevat kostprijs als die vooraf gekend is. Bij subregistratie is de kostprijs verplicht vanaf vertrek.
  - `serializeChironPayload()`: eigen serializer die coördinaten met `toFixed(5)`, afstand met `toFixed(3)` en prijs met `toFixed(2)` als ruwe JSON-getallen uitschrijft (geen strings). Die tekst wordt letterlijk verstuurd en in de audit bewaard.
  - `validateChironPayload` met alle regels uit 1.5 (nummerplaat ≥7 tekens en alfanumeriek, pasnummer alfanumeriek, coördinatenbereik + Europa + geen 0,0, tijd max 5 dagen oud en niet in de toekomst, vertrek ≤ aankomst, prijs 0 → contract in elke status, contractperiode).
- chiron-proxy neemt voortaan alleen `ride_id, status, tijdstip, lat, lng` (+ afstand, prijs, betaalwijze, contract bij aankomst) aan. Nummerplaat, pasnummer, KBO en naam worden server-side opgehaald via rides → vehicles/drivers/companies.
- `broncreatiedatum` = het tijdstip van de gebeurtenis, dat bij elke nieuwe poging hetzelfde blijft (in fase 3 opgeslagen in de outbox).
- De test-functies gebruiken dezelfde builders en serializer, testcoördinaten met 5 significante decimalen en een identiek vertrektijdstip in vertrek en aankomst.
- Tests: snapshots van exact de structuren uit §B (aankomst met contract, met subregistratie), de serializer (50.85030, 21.130, 0.00) en één test per validatieregel.

## FASE 2 — Foutcodes en foutafhandeling
- `_shared/chiron-error-codes.ts` wordt volledig vervangen door de lijst uit §D (code, type, NL-betekenis). Een script genereert `src/lib/chiron-error-codes.ts` uit die bron. Een Vitest-test faalt als de twee niet overeenkomen.
- De classificatie gebeurt op het `type`-veld, met de code als fallback, en levert `REJECTED | SEQUENCE | NEEDS_CORRECTION | SENT_WITH_WARNINGS | NOTICE`. Een onbekende code of type wordt NEEDS_CORRECTION met melding. De niet-gedocumenteerde types verdwijnen.
- HTTP-fouten: 401 "Invalid credentials" of "Authentication missing" → `failed_config` (geen retry). 400 "Access token invalid" → cache van dat bedrijf wissen, één nieuwe poging. 5xx, 429, time-out of netwerkfout → tijdelijk. "Invalid path or operation" → melding naar de admin.
- chiron-oauth: `AbortSignal.timeout(10000)` op elke fetch. Dit is een externe overheids-API, geen AI-call, dus een time-out is hier gewenst. Verder: JWT `exp = iat+300`, `invalidateToken(cacheKey)`, en PKCS#1 wordt bij het opslaan in encrypt-credentials omgezet naar PKCS#8 en gevalideerd door een testhandtekening.
- chiron-proxy geeft bij Chiron-fouten altijd HTTP 200 terug met `{success:false, state, errorCodes, errors[]}`. chironApi.ts leest dat uit. Bij NEEDS_CORRECTION of REJECTED sluit de rit lokaal af met een duidelijke status en krijgt de manager een taak.
- Tests: een matrix met één voorbeeld per type en per HTTP-fout, en een test dat "Access token invalid" leidt tot een nieuw token en een geslaagde tweede poging (fetch gemockt).

## FASE 3 — Transactionele outbox
- Migratie: tabel `chiron_outbox` exact zoals in 3.1, met `UNIQUE(company_id, ritnummer, message_type)` en de GRANTs. RLS: lezen voor manager van het eigen bedrijf en platform_admin. Schrijven alleen via service role en RPC.
- RPC's `start_ride(...)` en `complete_ride(...)` (security definer, auth-check, betalings- en vergunningsgate) werken de rit bij en maken de outbox-rij aan in één transactie. `broncreatiedatum` = gebeurtenistijdstip.
- RPC `claim_chiron_outbox(limit)` met `FOR UPDATE SKIP LOCKED`. Een aankomst wordt alleen geclaimd als het vertrek `sent` of `sent_with_warnings` is.
- Edge function `chiron-outbox-worker` (CRON_SECRET, elke minuut; dit is nodig omdat mislukte verzendingen tijdsgebonden opnieuw moeten worden geprobeerd): backoff 1/2/5/15/30 min en daarna elk uur. Na 3 dagen escalatie, na 5 dagen `expired`. Elke poging wordt gelogd in `chiron_api_calls`.
- chiron-proxy wordt "verstuur deze outbox-rij nu" (realtime poging direct na de RPC). De oude idempotentiecheck wordt verwijderd.
- Correctie door de manager: RPC `correct_and_resend_outbox(id, fields)` maakt een nieuwe payload, zet attempts terug op 0 en schrijft een auditlog.
- Offline: de wachtrij bewaart ritacties (start/complete) met het gebeurtenistijdstip. Synchronisatie sorteert op tijdstip en roept de RPC's aan.
- View `ride_chiron_status` uit de outbox, getoond in RidesTab en in de admin api-compliance-tab, met een knop "corrigeren en opnieuw versturen".
- Tests: gelijktijdige claim → één verzending, simulatie van een storing → exact één keer in de juiste volgorde, offline volgorde vertrek vóór aankomst (Vitest).

## FASE 4 — Randgevallen
- auto-close: geen verzonnen prijs of 0,0-coördinaten meer. Bij ontbrekende gegevens krijgt de manager een taak met deadline vertrek + 5 dagen. Bij complete gegevens gaat de aankomst via de outbox.
- started → cancelled: er wordt niets verstuurd, de rit wordt gemarkeerd als "open vertrek bij Chiron" en verschijnt in een lijst voor de manager. Het gedrag staat in een centrale configuratie (`CHIRON_CANCEL_POLICY`).
- Klanten met contract: een verplicht vinkje "geregistreerd in Chiron-portaal" plus start- en einddatum (nieuwe kolommen op `customers`). Een prijs van 0 kan alleen met een bevestigd en geldig contract (controle in de RPC).
- De gates PAYMENT_OVERDUE en MISSING_EXPLOITATIE blijven ongewijzigd en worden ook in de RPC's gecontroleerd.

## FASE 5 — Monitoring
- De outbox-worker en een bestaande dagelijkse controle sturen meldingen via send-transactional-email: pending langer dan 15 min, needs_correction/rejected (met NL-uitleg uit de tabel), failed_config, escalatie en expired. Nieuwe e-mailtemplates.
- In de admin api-compliance-tab per bedrijf: aantal ritten, verzonden, met waarschuwing, te corrigeren, verlopen en laatste succes (RPC op de outbox).
- monitor-api-health gebruikt de outbox als bron.

## FASE 6 — Privacy
- Instelling `chiron_retention_months` (standaard 24) in site_settings. Een dagelijkse job maskeert pasnummer en GPS in de payloads van `chiron_api_calls` en `chiron_outbox`. Status en foutcodes blijven bewaard.
- De RLS-policies worden gecontroleerd en gerapporteerd. Daarna wordt alles beperkt tot het eigen bedrijf (manager) en platform_admin.
- Het pasnummer wordt gemaskeerd getoond in de UI. Een platform_admin kan het tonen op aanvraag, en dat wordt gelogd in admin_activity_log.

## Testgevallen T1–T19
T3–T6, T16 → unittests (fase 1). T7–T9 en T15 → matrix plus één gecontroleerde run tegen mow-acc (fase 2). T10–T14 en T17 → worker- en RPC-tests (fase 3). T11 → fase 3/4. T18 → fase 0. T1, T2 en T19 → handmatige run tegen de acceptatieomgeving na fase 3. Er gaan nooit testberichten naar productie.

## Vragen vóór fase 0
1. Moet APEX ooit "reservatie"-berichten versturen (bijvoorbeeld bij dispatch)? Standaard: nee.
2. Is de Europa-bounding box en een tolerantie van 2 minuten voor klokverschil akkoord?
