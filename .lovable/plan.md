# Plan: bevindingen productie-audit 1 oktober

Twee delen. Deel 1 (fase H) wordt uitgevoerd na akkoord, daarna volgt een verslag en een stop. Deel 2 (I, J, K) is enkel planning. Er vertrekken geen mails, geen Stripe-live-acties en geen Chiron-productieberichten. Berichtopbouw, serializer, foutcodetabel en OAuth blijven onaangeroerd.

## Wat ik nu aantref (gelezen vóór dit plan)

| Punt | Bevinding in code/database |
|---|---|
| K1 | `create-manager-user` r.41 logt de volledige body, inclusief wachtwoord. R.182 gebruikt `listUsers()` (alleen de eerste 50). Bij een bestaand e-mailadres wordt een rol toegevoegd (r.188). R.219 zet `email_confirm: true`. R.267+ maakt `resetLink` aan en geeft die terug. **Bevestigd.** |
| K2 | `create-driver-user` r.149 gebruikt `listUsers()`. R.199 roept `updateUserById(..., { password })` op een bestaand account aan. R.256 zet `email_confirm: true`. Er is geen uitsluiting voor admin/sales. **Bevestigd.** |
| K3 | `companies` heeft één UPDATE-policy zonder WITH CHECK (`id = get_user_company_id` of admin). `authenticated` heeft een volle tabel-UPDATE. Er is geen guard-trigger; alleen de triggers voor `booking_slug` en `updated_at` bestaan. **Bevestigd.** Schermen die schrijven: CompanyTab, BillingAddressTab, SettingsTab, SepaMandateCard, PricingPlanSelector, useOnboardingProgress (4×), CompaniesTab (admin). Welke kolommen elk scherm schrijft, lees ik als eerste stap van H na. |
| K4 | `send-driver-credentials-email` neemt ontvanger, wachtwoord en URL uit de request over en zet het wachtwoord in de HTML. `send-manager-credentials-email` neemt `resetLink` en `checkoutUrl` uit de request en controleert geen JWT. `resend-driver-credentials-email`, `send-chat-notification` en `send-transactional-email` controleren geen rol. `send-transactional-email` heeft `verify_jwt=true`, wat de anon-sleutel wel doorlaat. **Bevestigd** voor alle vijf. Dat er bij de eerste vier geen auth-controle is, haal ik uit de grep: daar staat geen getUser- of rolcontrole in. |
| Sales-assistant | Geen JWT- of rolcontrole, en `verify_jwt=false`. **Bevestigd.** |
| M1 | `stripe-webhook` (r.141, 318) en `onboarding-chat` gebruiken `company_name`. Het juiste kolomschema controleer ik in fase I. |
| M6 | `listUsers()` komt ook voor in reset-frades-password, reset-admin-password, admin-grant-subscription, admin-check-email en admin-full-onboarding. |

## DEEL 1 — Fase H (hotfix)

**Gedeelde helper** `_shared/authz.ts`:
- `findUserByEmail`: opzoeken via een SECURITY DEFINER-RPC `admin_find_user_by_email(email)` op `auth.users`. Die is enkel uitvoerbaar met service role.
- `requireRoles(req, roles[])`: geeft 401 of 403 terug.
- `requireServiceRole(req)`: vergelijkt de bearer-token met de service-key.
- `escapeHtml`.

**K1 `create-manager-user`**
- Het loggen van de body verdwijnt.
- Registratiemodus met een bestaand e-mailadres: een neutrale fout ("Registratie kon niet voltooid worden"). Er wordt geen rol toegevoegd en er wordt niets aangemaakt.
- `createUser` gebeurt zonder `email_confirm`. Supabase verstuurt dan zelf de bevestigingsmail, via de bestaande auth-email-hook.
- `resetLink` en andere links verdwijnen uit alle responses. In de adminmodus gaat de link enkel per mail naar het adres zelf, via een interne aanroep met service role.
- **Acceptatie:** registratie met het e-mailadres van een admin, sales-gebruiker of manager geeft een neutrale fout. Het aantal `user_roles` en `auth.users` blijft daarbij gelijk. Dat bewijs ik met een echte HTTP-aanroep en een tel-query voor en na. Dat gebeurt met een nep-domein dat al bestaat. Zo wordt er niets aangemaakt en vertrekt er geen mail.

**K2 `create-driver-user`**
- `updateUserById` met wachtwoord verdwijnt.
- Bij een bestaand e-mailadres:
  - met rol platform_admin of sales: weigeren (`email_reserved`);
  - anders: weigeren met de melding "Dit e-mailadres heeft al een account; vraag de eigenaar…". Koppelen via een uitnodiging plan ik in fase I (M6) als aparte flow, zodat de hotfix klein blijft.
- `email_confirm: true` verdwijnt. De chauffeur krijgt een uitnodiging (`inviteUserByEmail`) in plaats van een wachtwoord.
- **Acceptatie:** een poging met het e-mailadres van een admin, sales-gebruiker of manager laat de wachtwoordhash (`encrypted_password`), `updated_at` en rollen ongewijzigd. Dat controleer ik met een query voor en na.

**K3 `companies`**
- Migratie: tabel-UPDATE intrekken voor `authenticated`. Daarna komt een kolom-GRANT UPDATE op een witte lijst: naam, adres, telefoon, contact, e-mail, branding/booking, exploitatievergunning, klachteninstantie/-telefoon, `vat_rate_passenger`, factuuradresvelden en onboarding-voortgangsvelden. Die laatste bepaal ik na het nalezen van de schermen.
- Er komt een trigger `guard_company_protected_fields` (BEFORE UPDATE). Voor `authenticated` zonder `apex.company_rpc='on'` weigert die elke wijziging aan de opgesomde abonnements-, Stripe-, status-, KBO-, admin-, `manual_*`-, `sepa_*`-, `selected_plan_id`- en `lifecycle_state`-velden. Een platform_admin passeert. De bestaande RPC's zetten de vlag.
- De policy krijgt een WITH CHECK die `id` vastzet.
- Schermen die beschermde velden schrijven, gaan naar RPC's:
  - planselectie via een nieuwe `select_plan`, met validatie tegen `pricing_plans`;
  - SEPA-referentie via de bestaande edge function `create-sepa-mandate` met service role;
  - onboarding-lifecycle via RPC's of server-side afleiding.
- **Acceptatie:** als manager weigert de database elk beschermd veld, en dat per veldgroep. Bedrijfsgegevens, onboarding en opzeggen/pauzeren werken wel. Dat bewijs ik met een rollback-transactie als manager, chauffeur, sales-gebruiker en manager van een ander bedrijf, en met een Playwright-run van CompanyTab en SubscriptionTab.

**K4 mailfuncties**
- `send-driver-credentials-email`, `send-manager-credentials-email`, `send-chat-notification` en `send-transactional-email` worden enkel met service role aanroepbaar.
- `resend-driver-credentials-email`: login als manager van dat bedrijf. De server haalt de ontvanger uit `drivers`/`auth.users` en stuurt een recovery-mail naar dat adres.
- Inhoud uit de request wordt niet meer overgenomen: geen ontvanger, links of HTML. Alle waarden gaan door `escapeHtml`. Wachtwoorden verdwijnen uit mails.
- Aanroepers in de app (bv. GenerateCredentialsDialog, chat) gaan via de server-side functies, die intern doorsturen.
- **Sales-assistant:** `requireRoles(['sales','platform_admin'])`.
- **Acceptatie:** curl zonder header en met de anon-sleutel geeft 401 of 403 voor alle zes functies. Ook een manager-JWT op sales-assistant geeft 403. De controle gebeurt vóór elke verzending, dus er vertrekt geen mail.

**Verslag H bevat:**
- de gewijzigde bestanden en migraties;
- de curl-resultaten en de rollback-proeven per rol;
- een bevestiging dat er niets anders gewijzigd is;
- de misbruik-query's:
  - `user_roles` met `created_at` sinds de eerste deploy van `create-manager-user` (datum uit de git-log of de functie-logs), met e-mail en rol;
  - `auth.users` met `updated_at` of `last_sign_in_at` in die periode voor admin- en sales-accounts;
  - auth-logs (`analytics_query` op `auth_logs`) met inlogs op die accounts, voor zover de bewaartermijn van de logs dat toelaat. Die beperking meld ik.

## DEEL 2 — Fase I (integriteit, privacy, facturatie)

| Punt | Wat / waar | Acceptatie en live bewijs |
|---|---|---|
| H1 | `guard_ride_protected_fields` uitbreiden naar INSERT én UPDATE. Bij INSERT door `authenticated`: alleen draft/assigned en geen Chiron-, start-, eind-, afstand-, kostprijs- of fout-velden. `ritnummer` en `company_id` worden onwijzigbaar. Prijs, betaalwijze, contract, subregistratie, voertuig en chauffeur liggen vast vanaf `started`. WITH CHECK op `company_id`. Kolom-GRANT UPDATE beperkt tot toegelaten velden; de sessievlag blijft als tweede laag. | Rollback-poging per rol (anon, chauffeur, eigen manager, manager van ander bedrijf, sales) per veld. Daarna rijdt Playwright de chauffeurs- en dispatchflow. |
| H2 | `generate-sample-rides` verwijderen (code en deployment). Migratie `rides.is_demo boolean default false`. Ritten markeren als: ritnummer `APEX-%` zonder outbox- of `chiron_api_calls`-bewijs. De lijst gaat eerst naar jou, en ik markeer pas na jouw akkoord. Uitsluiten uit documentData, `get_rides_stats`, `get-public-stats`. | De functie geeft 404. Een telling toont dat demo-ritten ontbreken in de statistieken en de PDF. |
| H3 | `onboarding-chat`: JWT als manager verplicht. Alleen de rollen user en assistant, max. 20 berichten en 2000 tekens per bericht. `companyContext` wordt server-side geladen en tool-meldingen worden begrensd. | anon geeft 401. Een te lange invoer geeft 400. |
| H4 | Een voorstel voor privacybeleid, verwerkersovereenkomst en voorwaarden. Daarbij hoort een verwerkingsregister met gegevens, doel, rechtsgrond, bewaartermijn en subverwerkers met hun regio. Vermeld worden Frades BV met KBO, een vaste versiedatum en de continue GPS-tracking. | Een voorstel ter juridische controle, nog niet gepubliceerd. |
| M1 | `stripe-webhook`/`onboarding-chat`: `company_name` wordt `name` (schema eerst gecontroleerd), en `error` wordt gelogd. | Een Deno-test met een mock. |
| M2 | `reset_chiron_test_phase` reset enkel de rijen met `environment='test'`. | Een rollback-proef toont dat de productierij ongewijzigd blijft. |
| M3/M4 | Een volledige lijst van SECURITY DEFINER-functies uit `pg_proc` en `has_function_privilege`, met de controle per functie. EXECUTE intrekken op de interne en triggerfuncties en op `email_queue_*`. Een bedrijfscontrole in de vier get-functies. | Een tabel in het verslag. Een rollback-aanroep als een ander bedrijf geeft `forbidden`. |
| M5/M6 | Geen wachtwoorden meer in responses of mails (`update-driver-password`, `reset-frades-password`, `create-sales-user`). Overal `findUserByEmail`. De uitnodigingskoppelflow voor bestaande accounts als chauffeur. | Een grep toont nul `listUsers` en nul password in responses. Deno-tests. |
| M7 | `get-public-stats`: enkel echte ritten, zonder fallback (bij een fout `null`, en de UI verbergt de cijfers). Cron en functie `simulate-demo-rides` verwijderen. | curl en een `cron.job`-query. |
| M8 | Eén instelbare bewaartermijn waaruit `cleanup_old_ride_data` en de maskering lezen. | Een rollback-proef met een oude rij. |
| M9 | `requireCronSecret` op alle cronfuncties. Cron-jobs lezen de vault-secret. | curl zonder secret geeft 401. |
| M10 | KBO-formaat en modulo-97 server-side (`create-manager-user` en een trigger). Uniek per actief bedrijf. Nieuw bedrijf krijgt `admin_verification_status='pending'`, met een poort vóór productie-credentials. | Ongeldig KBO of duplicaat geeft een fout. |
| Laag | `user-scalable=no` weg. 5 vertalingen aanvullen. Rate limit en lengtecontrole op anon-inserts in `client_error_logs`/`chat_leads`. Bucketlimieten. `.single()` op `user_roles` wordt `.maybeSingle()`. Publieke boeking: de prijs wordt server-side berekend. `config.toml` opschonen. | Tests en rollback-proeven. |
| Vermoedens | Controleren: `documents`-bucket-policies, submit-website-lead, send-contact-email, public-maps-proxy, handle-email-*, auth-email-hook, get-subscription-stats, verify-pricing-sync, seed-dev-data. Elk krijgt de passende auth, rate limit of verwijdering. | curl per functie, met het resultaat in de tabel. |

## Fase J — Chiron B, C, D

Fase B1–B4 en C uitvoeren zoals eerder goedgekeurd: offline afronden, opnieuw versturen na herstelde koppeling, contractdatums in Brusselse tijd, `price_fixed`, documentcorrecties en dienstgroepering bij minder dan 4 uur pauze. Daarna:
- een runplan voor mow-acc met de testgevallen T1–T19 en verwachte codes, enkel na jouw akkoord;
- een draaiboek voor de toesteltest offline (vliegtuigmodus, starten en afsluiten, synchroniseren, onbetaalde factuur).

## Fase K — operaties

- **Back-up:** wat Lovable Cloud biedt, documenteren in `docs/OPERATIONS.md`, met de herstelprocedure en voorgestelde RPO/RTO.
- **Afhankelijkheden:** `security--dependency_scan` voor npm. De esm.sh- en deno.land-imports krijgen vaste versies.
- **Auth:** controleren met configure_auth op:
  - leaked password protection;
  - minimale lengte van wachtwoorden;
  - e-mailbevestiging;
  - toegelaten redirect-URL's;
  - sessieduur.
- **Linter:** alle waarschuwingen in een tabel met ernst en oplossing.
- **Preview en productie:** delen dezelfde database (bevestigd in de projectinfo). Voorstel: werken met drafts en een geïsoleerde backend voor riskante wijzigingen, met strikte regels (geen seed of demo op de gedeelde database).

## Eindcontrole

- Een tabel "bevinding → bewijs" voor K1–K4, H1–H5, M1–M10 en de lage punten. Elk bewijs is een test, een query of een HTTP-aanroep met het resultaat.
- Alle Deno- en Vitest-tests groen, inclusief de 5 vertaaltests.

## Technische aandachtspunten

- Kolom-GRANT op `companies` vereist dat `select('*')`-updates in de UI enkel toegelaten kolommen sturen. Elke `.update({...})` wordt nagelopen.
- `send-transactional-email` blijft intern bruikbaar voor de e-mailwachtrij en de webhook. Die gebruiken al service role.
- Bestaande ritten en bedrijfsdata worden niet verwijderd of gewijzigd zonder akkoord.
