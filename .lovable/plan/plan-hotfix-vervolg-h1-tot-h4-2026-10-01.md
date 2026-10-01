# Plan: hotfix vervolg — H1 tot H4

Na elk onderdeel doe ik een live controle. Op het einde stop ik met een verslag. Ik verstuur geen mails, doe niets in Stripe-live en stuur geen Chiron-productieberichten.

## Wat ik nu aantref
- Op `rides` staan nu 4 regels. "Insert rides" en "Update rides" gelden voor de rol public. De UPDATE-regel heeft geen WITH CHECK, dus `company_id` kan bij een update wijzigen. De rollen anon en authenticated hebben rechten op de hele tabel.
- `generate-sample-rides` wordt niet meer vanuit de app aangeroepen. Er staat alleen nog een verwijzing in `config.toml`.
- `onboarding-chat` wordt aangeroepen vanuit `useOnboardingChat.ts`. De functie heeft geen JWT-controle.
- De pagina's `PrivacyPage`, `DpaPage` en `TermsPage` bestaan al.

## H1 — Ritten aanmaken en wijzigen
Ik schrijf een migratie met deze onderdelen.
- **Rechten:** anon verliest alle rechten op `rides`. Voor authenticated komen er per kolom rechten voor INSERT en UPDATE, alleen op de velden voor planning en dispatch. Ritnummer en bedrijf staan niet in de lijst voor UPDATE.
- **Regels:**
  - De INSERT- en UPDATE-regels gelden voortaan voor authenticated. De UPDATE-regel krijgt een WITH CHECK die het bedrijf vastzet op het eigen bedrijf.
  - De INSERT-regel krijgt dezelfde controle op het bedrijf.
- **Trigger `guard_ride_protected_fields`**, uitgebreid:
  - INSERT door authenticated mag alleen met status draft of assigned. Daarbij moeten `chiron_status`, `start_*`, `end_*`, `afstand_km`, `kostprijs_eur` en `is_error` leeg zijn.
  - Ritnummer en bedrijf zijn nooit wijzigbaar.
  - Zodra de rit gestart is, zijn deze velden vergrendeld: prijs, betaalwijze, contractvelden, subregistratie, voertuig en chauffeur.
  - De vaste RPC's blijven werken via de bestaande vlag.
- **Vooraf:** ik inventariseer de inserts en updates in de app: dispatch, nieuwe rit door de chauffeur, claimen, pool, annuleren en publieke boeking. Ontbreekt er een kolom in de rechten, dan voeg ik die toe in plaats van een scherm te breken.
- **Live bewijs** (teruggedraaid): als anon, chauffeur, eigen manager, manager van een ander bedrijf en sales probeer ik:
  - een rit aanmaken met status completed;
  - het bedrijf wijzigen;
  - het ritnummer wijzigen;
  - de prijs van een gestarte rit wijzigen.
  Al die pogingen moeten geweigerd worden. Daarnaast moet een normale nieuwe rit, toewijzing, claim of annulering lukken.

## H2 — Voorbeeldritten
- `generate-sample-rides` gaat weg: de code, de deployment en de verwijzing in `config.toml`. Daarna controleer ik dat de functie 404 geeft.
- Er komt een kolom `rides.is_demo boolean default false`. Ik markeer de ritten `APEX-…` waarvoor er geen Chiron-bewijs is (geen rij in `chiron_api_calls`/outbox). Vóór de markering bezorg ik je eerst de telling. Er wordt niets verwijderd.
- Demo-ritten worden uitgesloten in `get_rides_stats`, `get-public-stats`, de documenten (rittenstaat en vervoersbewijs) en de rittenlijst.
- **Bewijs:** de tellingen vóór en na, en de statistieken zonder demo-ritten.

## H3 — Onboarding-chat
- Een geldige login is verplicht, als manager van het bedrijf of als admin. Het bedrijf zelf komt server-side uit de database. Wat de app als `companyContext` meestuurt, wordt genegeerd.
- Enkel de rollen user en assistant worden aanvaard. Er gelden maximaal 20 berichten en 2000 tekens per bericht. De antwoorden en meldingen van de tools worden ook begrensd.
- De gebruiker krijgt maximaal 30 aanvragen per uur. Dat volg ik bij in een bestaande tabel of in de chatgeschiedenis. Er komt geen nieuwe tabel als het zonder kan.
- **Bewijs:** de HTTP-aanroep zonder login en met enkel de anon-sleutel geeft 401. Een te lang bericht of een systeemrol geeft 400.

## H4 — Privacybeleid, verwerkersovereenkomst, voorwaarden
- Ik stel nieuwe teksten voor, in NL, EN en FR, met:
  - Frades BV met het KBO-nummer;
  - een vaste versiedatum;
  - de vermelding van continue GPS-tracking tijdens een rit.
- Er komt een verwerkingsregister: gegevens, doel, rechtsgrond, bewaartermijn en subverwerkers met regio. De subverwerkers zijn Lovable Cloud, de e-maildienst, Stripe, Billit, Mapbox en de AI-gateway.
- De bewaartermijn staat er als "nog te bepalen na juridisch advies". Ik verzin geen termijn.
- Op de pagina's staat een duidelijk label "ontwerp – juridisch na te kijken". Dat label haal je zelf weg na nazicht.

## Technisch
- Ik doe geen wijzigingen aan de berichtopbouw, de serializer, de foutcodes of OAuth.
- Elke nieuwe functie krijgt alleen de EXECUTE-rechten die nodig zijn. Na de migraties draai ik de linter en los ik de nieuwe meldingen op.
- Ik voer Vitest- en Deno-tests uit, en de app moet bouwen.
