# Plan: interne controle sluiten en nepritten uitsluiten

Ik raak de Chiron-berichtopbouw, de serializer, de foutcodetabel en OAuth niet aan. Ik verstuur geen mails, doe niets met Stripe-live en stuur niets naar Chiron-productie.

## Wat ik nu aantref
- **Punt 1:** `isServiceRole` in `_shared/auth.ts` heeft nog altijd de tweede tak. Die leest `role` uit de payload, zonder de handtekening te controleren. De kwetsbaarheid bestaat dus echt. `requireServiceRole` wordt gebruikt in deze functies: send-manager-credentials-email, send-driver-credentials-email, send-manager-welcome-email, send-transactional-email, send-chat-notification en revoke-sepa-mandate.
- **Punt 2:** in de database staan precies 20 ritten die aan de voorwaarde voldoen. Geen enkele rit staat al op `is_demo = true`.
- **Afwijking van de opdracht:** de filter op `is_demo` bestaat nu alleen in `get-public-stats`, `get_rides_stats` (de migratie van daarnet) en de rittenlijst (`RidesTab`). De documenten zelf filteren nog niet. De rittenstaat en het vervoersbewijs worden opgehaald in `src/lib/documentData.ts`, en daar staat geen filter. Door de markering alleen zouden de 20 ritten dus nog in die documenten verschijnen.

## 1. Interne controle
- Ik vervang `isServiceRole` door de versie uit de opdracht. Alleen een exacte vergelijking met `SUPABASE_SERVICE_ROLE_KEY` geldt nog.
- Ik voeg een unit-test toe (Deno): een vervalst token met `role: service_role` geeft `false`, de echte sleutel geeft `true`.
- Ik controleer dat alle interne aanroepers de letterlijke sleutel meesturen: `functions.invoke` met de admin-client en `fetch` met `Bearer ${SERVICE_ROLE_KEY}`. Stuurt een aanroeper iets anders mee, dan meld ik dat en pas ik die aanroeper aan.
- Daarna zet ik de zes functies opnieuw online.
- **Bewijs:**
  - POST met een vervalst token naar send-manager-credentials-email en send-driver-credentials-email geeft 403.
  - Een interne aanroep met de echte sleutel komt voorbij de controle. Ik gebruik daarvoor een driverId die niet bestaat, zodat er niets vertrekt: verwacht is 400 "Chauffeur heeft geen login" in plaats van 403.

## 2. Nepritten uitsluiten
- Ik voer de UPDATE uit de opdracht uit via een data-actie (niet via een migratie) en rapporteer hoeveel rijen gewijzigd zijn (verwacht: 20).
- In `documentData.ts` voeg ik `is_demo = false` toe aan de zoekopdrachten voor de rittenstaat en het vervoersbewijs. Een gevraagde demo-rit geeft geen document en toont de melding "Rit niet beschikbaar".
- **Bewijs:**
  - telling vóór en na;
  - `get_rides_stats` per betrokken bedrijf, vóór en na;
  - `get-public-stats` via HTTP, waarbij `total_rides` met 20 daalt na het verlopen van de cache van 5 minuten;
  - een query volgens dezelfde logica als `documentData` die 0 demo-ritten teruggeeft;
  - de app-tests en de build.
