# Plan: auditpunten M1–M10 en L1–L8

Werkwijze: ik werk fase per fase en stop na elke fase met een verslag. Dat verslag bevat de gewijzigde bestanden, de migraties, de tests en wat ik live gecontroleerd heb. Ik raak niet aan: chiron-payload/serializer, de foutcodetabel en OAuth. Ik verstuur geen mails, raak Stripe-live niet aan en stuur niets naar Chiron-productie. Elke regel die ik verscherp, test ik live met een poging die achteraf wordt teruggedraaid.

## Wat ik nu aantref

| Punt | Bevinding | Open? |
|---|---|---|
| M3 | Gebruikers met en zonder login mogen `generate_invoice_number` en `generate_sepa_mandate_reference` uitvoeren | Ja |
| M4 | `get_effective_subscription`, `get_lifecycle_state` en `get_onboarding_status` doen geen controle op `_can_manage_company` of op admin. Iedereen met een login mag ze uitvoeren | Ja |
| M9 | Code: geen `requireCronSecret` in `send-onboarding-reminders` en `billing-notifications-cron`. De cron-jobs heb ik niet kunnen lezen: ik had geen toegang tot het cron-schema | Ja (code). Cron-jobs: nog na te kijken |
| M7 | `simulate-demo-rides` bestaat nog, in de code én in `config.toml`. De cron-job heb ik nog niet gezien (zie M9) | Ja |
| L8 | `generate-sample-rides` en `close-orphaned-ride` staan niet meer in `config.toml`. `simulate-demo-rides` staat er wel nog. Of elke overige entry bij een bestaande map hoort, controleer ik nog | Deels |
| L3 | `client_error_logs` en `chat_leads` hebben een vrije INSERT-regel voor anon en authenticated | Ja |
| L1 | In `index.html` staan `maximum-scale=1` en `user-scalable=no` | Ja |
| M5 | `reset-frades-password` maakt wachtwoorden met Math.random en logt het e-mailadres. `create-sales-user` geeft `temp_password` terug en gebruikt Math.random. `update-driver-password` zet een wachtwoord dat de manager kiest; of de functie dat mailt of teruggeeft, kijk ik na in fase 2 | Ja |
| M6 | `listUsers` komt nog voor in `reset-frades-password`, `reset-admin-password`, `admin-full-onboarding`, `admin-check-email` en `admin-grant-subscription`. Ook `create-manager-user` en `create-driver-user` vermelden het nog; per regel kijk ik na of het om een echte aanroep gaat | Ja |
| M10 | `create_registration_company` zet de status op "verified" | Ja. De KBO-controle kijk ik na in fase 2 |
| L6 | `.single()` op `user_roles` in `reset-admin-password`. De frontend zoek ik in fase 2 nog na | Ja |
| M1 | `stripe-webhook` vraagt op 2 plaatsen `company_name` op. Die kolom heet in werkelijkheid `name` | Ja |
| M2 | `reset_chiron_test_phase` sluit productiecredentials niet uit | Ja |
| M8 | `cleanup_old_ride_data` gebruikt een termijn van 1 jaar. In het privacybeleid staat "nog te bepalen" | Ja |
| L7 | `public-booking` geeft de `price_eur` van de klant door aan de RPC | Ja |
| L4 | De buckets `documents`, `email-assets` en `tenant-branding` hebben geen groottelimiet en geen lijst met toegelaten bestandstypes | Ja |
| L2 | Er falen 5 vertaaltests voor EN/FR | Ja |

## Fase 1 — Rechten en toegang
- **M3:** ik trek EXECUTE in voor anon en authenticated. Alleen service_role houdt het recht. Eerst zoek ik alle aanroepers op. Als een aanroeper (bijvoorbeeld een trigger of een SECURITY DEFINER-functie) als owner draait, blijft die gewoon werken.
- **M4:** de drie functies krijgen bovenaan een controle: service role, `_can_manage_company(id)` of platform_admin, anders `forbidden`. Gebruikers zonder login houden geen EXECUTE-recht.
- **M9:** `requireCronSecret` komt in beide functies. Ik pas de cron-jobs aan zodat ze `x-cron-secret` meesturen uit de vault, zoals bij de Chiron-cron.
- **M7:** ik verwijder de job `simulate-demo-rides-hourly` met `cron.unschedule`. Daarna verwijder ik de functie: de code, de deployment en de vermelding in config. Ik meld ook of `seed-demo-data` of `seed-dev-data` in een cron-job voorkomt.
- **L8:** ik ruim `config.toml` op tegen de lijst met mappen.
- **L3 (aanpak):** ik haal de anon-INSERT-regels weg en vervang ze door twee SECURITY DEFINER-RPC's: `log_client_error(...)` en `submit_chat_lead(...)`. Die doen het volgende:
  - ze controleren de lengte van de velden en het formaat van het e-mailadres;
  - ze beperken het aantal inzendingen: maximaal 30 foutmeldingen per minuut per sessie-hash en maximaal 5 leads per uur per e-mailadres;
  - ze tellen via de bestaande tabel, zonder nieuwe tabel.

  De aanroepen in de app (de fetch-interceptor in `errorLogger.ts` en de chat) zet ik om naar `rpc`.
- **L1:** ik pas de viewport-meta aan.
- **Live:** ik doe deze pogingen als anon, chauffeur, eigen manager, manager van een ander bedrijf en sales (sales als het account bestaat):
  - de tellers oproepen;
  - de drie statusfuncties oproepen voor een ander bedrijf;
  - een vrije insert proberen.

  Daarnaast stuur ik HTTP-aanroepen naar beide cron-functies zonder geheim. Die moeten 401 geven.

## Fase 2 — Accounts en registratie
- **M5:** wachtwoorden worden nergens meer gemaild, teruggegeven of gelogd.
  - `create-sales-user` en `reset-frades-password` gaan over op een uitnodigingslink of herstellink. Die verstuur ik met `generateLink` en de bestaande mailroute, maar tijdens het werk vertrekt er niets.
  - `update-driver-password` stuurt de chauffeur een herstellink, zonder wachtwoord in het antwoord.
  - Ik verwijder logs die een e-mailadres of wachtwoord bevatten.
- **M6:** elk `listUsers`-gebruik om op e-mail te zoeken, gaat over naar `admin_find_user_by_email`.
- **M10:** een nieuw bedrijf krijgt `admin_verification_status='pending'`. Ik weiger een KBO-nummer dat al bij een niet-geannuleerd bedrijf hoort. Dat dwing ik af in de RPC en met een partiële unieke index, na een controle op bestaande dubbels. Bestaan er dubbels, dan meld ik ze eerst.
- **L6:** ik vervang `.single()`/`.maybeSingle()` op `user_roles` door een lijst met rollen. Dat doe ik in de functies en in de app.
- **Live:** een tweede registratie met hetzelfde KBO wordt geweigerd. Een nieuw bedrijf staat op pending. Een gebruiker met twee rollen haalt zijn rollen op (teruggedraaid).

## Fase 3 — Betaling, retentie, opslag en overige
- **M1:** ik zet `company_name` om naar `name` en log de fout als de query mislukt. Ik test met een gesimuleerd event in de testmodus, zonder dat er een mail vertrekt.
- **M2:** de reset zet alleen nog `test_phase_completed_at` terug en wist de testritten. Ik raak geen credentials met `environment='production'` meer aan.
- **M8:** de termijn wordt 5 jaar. In het privacybeleid (`legalContent.ts`, NL/EN/FR) zet ik "5 jaar" voor ritgegevens en GPS.
- **L7:** `public-booking` negeert `price_eur`. De RPC berekent de prijs server-side met de `company_pricing_config` van het bedrijf en de routeafstand die de server ophaalt. Lukt dat niet, dan blijft de prijs leeg. Het formulier toont de prijs alleen nog als schatting.
- **L4:** dit zijn de voorgestelde limieten.

  | Bucket | Max grootte | Toegelaten types |
  |---|---|---|
  | `documents` | 10 MB | PDF, JPEG, PNG, WebP |
  | `tenant-branding` | 2 MB | PNG, JPEG, WebP, SVG |
  | `email-assets` | 2 MB | PNG, JPEG, WebP, SVG |
- **L2:** ik voeg de ontbrekende EN- en FR-sleutels toe.
- **L5:** ik meld een zwakte alleen als ik er een vind.

## Fase 4 — Controle
- Alle tests moeten groen zijn. Waar het zinvol is, komen er nieuwe tests: voor de cron-geheim, voor de prijs die genegeerd wordt en voor de rollenlijst.
- Ik herhaal de live controles voor M3, M4, M10 en L6.
- Het eindverslag geeft per punt een status: opgelost, bewust niet gewijzigd of beslissing nodig.

## Aannames
- "Actief bedrijf" voor KBO-uniciteit = elk bedrijf waarvan de lifecycle niet op `cancelled` staat.
- De serverprijs bij een publieke boeking volgt dezelfde formule (`calculateRidePrice`) als de app.
