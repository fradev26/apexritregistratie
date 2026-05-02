
# Gap-analyse & Migratievoorstel — Driver App

Dit is een **onderzoeksdocument**, geen bouwopdracht. Doel: helder maken wat de voorgestelde prompt vraagt, hoe dat zich verhoudt tot het bestaande APEX product, en welke route het meest verstandig is. Geen code, geen DB-wijzigingen.

---

## 1. Wat doet de driver app vandaag?

- **Eén-knops meter**: chauffeur drukt START bij vertrek, STOP bij aankomst. Geen lijst van vooraf toegewezen ritten.
- **Ritnummer wordt ter plekke gegenereerd** (`generateRitnummer`) — niet vooraf gepland.
- **Chiron is de hoofdfunctie**: elke START/STOP triggert een `vertrek`/`aankomst` POST naar MOW (Vlaamse overheid), met `chiron-proxy` edge function.
- **Voltooiingsmodal** vraagt afstand, kostprijs, contractnummer/contractant — Chiron-verplichte velden, géén UI voor klant/pickup/dropoff/betaalmethode.
- **Offline**: requests worden in `localStorage` gequeued en vanzelf verstuurd via `syncPendingTrips`.
- **Realtime audit**: `chiron_api_calls` tabel + `validate_ride_status_consistency` trigger (recent toegevoegd).
- **Strikte memory-rule**: *"No revenue or distance calculations in UI"* — APEX positioneert zich expliciet als compliance-tool, niet als dispatch/fleet-management.

## 2. Wat vraagt de prompt?

Een **ride-dispatch app** (Uber/taxi-bestelling-stijl):
- Vooraf geplande ritten met klant, pickup, dropoff, prijs, betaalmethode
- Statussen `assigned → started → arrived → completed → cancelled`
- Tabs Vandaag/Geplande/Voltooid + ritdetail-pagina
- Bottom-nav met "Verdiensten" tab
- Externe navigatie deeplinks (Waze/Google Maps)
- State machine, retry-deeplink, IndexedDB queue, Zustand
- Generieke "ride event" sync (Chiron-style maar niet Chiron-specifiek)

## 3. Conflict-matrix

```text
Onderwerp                  | Huidig APEX                       | Prompt                             | Conflict?
---------------------------+-----------------------------------+------------------------------------+----------
Wie maakt de rit?          | Chauffeur ad-hoc                  | Vooraf gepland (manager/dispatch)  | JA — kern
Klantgegevens in UI        | Niet aanwezig                     | Verplicht (naam, tel, adres)       | JA
Prijs/betaalmethode in UI  | Verboden door memory-rule         | Verplicht                          | JA
"Verdiensten" tab          | Verboden door memory-rule         | Verplicht                          | JA
Status-model               | vertrek/aankomst/geannuleerd      | assigned/started/arrived/completed | JA — naming
Chiron als externe API     | Hardcoded, hoofdfunctie           | "generieke ride-event sync"        | Deels
State machine              | Impliciet (booleans + chiron_status)| Expliciet centraal bestand        | Nee — pure win
formatLocalISOString       | Niet aanwezig (gebruikt toISOString)| Verplicht                         | Nee — pure win
Retry-deeplink             | Niet aanwezig                     | Verplicht                          | Nee — pure win
IndexedDB queue            | localStorage queue                | IndexedDB                          | Nee — upgrade
Zustand                    | useState + custom hooks           | Zustand                            | Nee — refactor
ride_event_log audit       | chiron_api_calls (al bestaat)     | ride_event_log                     | Naming overlap
Bottom navigation 4 tabs   | Geen (full-screen meter)          | 4 tabs                             | JA — UX-kern
```

**Vier conflicten zijn product-strategisch, niet technisch.** Ze raken de positionering "minimalist Chiron compliance" die in `mem://strategy/minimalist-compliance-focus` is vastgelegd.

## 4. Drie strategische opties

### Optie A — Volledig dispatch-model (volg prompt 1-op-1)

Wat: nieuwe tabellen (`customers`, klant/adres/prijs op `rides`), manager moet ritten plannen, chauffeur werkt vanuit queue. APEX wordt een dispatch-platform.

- **Voor**: voldoet aan prompt; aantrekkelijker voor grotere taxibedrijven
- **Tegen**: 
  - Botst met huidige positionering en pricing (compliance-only, lage prijs)
  - Manager dashboard heeft nu géén "rit plannen"-flow → maand werk
  - Chiron-flow moet behouden blijven (wettelijk) → twee parallelle datamodellen
  - Memory `minimalist-compliance-focus` moet vervallen
- **Geschatte scope**: 4–6 weken werk

### Optie B — Robuustheidsupgrade op huidige meter (architectuur-deel van de prompt)

Neem alle goede architectuur-ideeën uit de prompt over zónder het product-model te veranderen.

Wat wordt geadopteerd:
1. **Expliciete state machine** in `src/lib/rideStateMachine.ts` — transitie-tabel `null → vertrek → aankomst | geannuleerd`. Vervangt de impliciete logica in `DriverDashboard.tsx`.
2. **`formatLocalISOString` helper** in `src/lib/timeUtils.ts` — vervangt alle `.toISOString()` calls in de driver-flow. Voorkomt timezone-bugs (CH1405-klasse).
3. **Hard guarantee** `start_time < end_time` met fallback `end_time - 60s` als `start_time` ontbreekt.
4. **Idempotency-key** `(ride_id, event_type)` in `chiron-proxy` om duplicate POSTs bij retry te voorkomen.
5. **Retry-deeplink** `/driver?retry=<rideId>&event=aankomst` voor admin-trigger vanuit error-mails:
   - Validatie: UUID-check → rit bestaat → `is_error=true` → `event` matcht
   - Highlight + scrollIntoView + auto-trigger
   - Rode banner met IDs bij faal (geen silent fail)
6. **Generieke `useRetry(action, options)` hook** met exponential backoff.
7. **IndexedDB queue** vervangt huidige `localStorage` queue (groter, robuuster, structured).
8. **`visibilitychange` session-refresh** voor mobile background-kill.
9. **Service-layer regel**: alle Supabase-calls verhuizen uit `DriverDashboard.tsx` naar `src/services/rides.ts`.
10. **HTTP success check** in `chiron-proxy`: `status >= 200 && status < 300` (al meestal correct, audit nodig).
11. **`pt-safe`/`pb-safe` + 16px input-fonts** waar nog niet toegepast.

Wat NIET wordt geadopteerd (botst met product):
- Klant/pickup/dropoff/prijs/betaalmethode UI
- "Verdiensten" tab
- Bottom-nav met 4 tabs (meter blijft full-screen focus)
- Statusnamen `assigned/started/arrived/completed` (we houden Chiron-naming `vertrek/aankomst/geannuleerd` om audit/DB consistent te houden)

- **Voor**: lost echte risico's op (timezone, duplicates, silent failures), behoudt positionering, één product
- **Tegen**: voldoet niet aan letter van de prompt
- **Scope**: 1 week werk, gefaseerd in 3–4 PRs

### Optie C — Hybride: optionele queue bovenop meter

Voeg een tweede tab "Geplande ritten" toe waar managers vooraf ritten kunnen aanmaken (klantnaam + adres optioneel, geen prijs). Chauffeur kan kiezen: queue-item starten of ad-hoc START. Chiron-flow identiek voor beide.

- **Voor**: opent deur naar dispatch zonder positionering meteen op te geven; concurrent-feature voor sales
- **Tegen**: dubbel datamodel; manager-UI uitbreiden; "Verdiensten" tab nog steeds taboe → prompt deels niet vervuld
- **Scope**: 2–3 weken

## 5. Aanbeveling

**Optie B**, met deur open naar Optie C in een later traject.

Redenen:
- De prompt is duidelijk gekopieerd uit een generiek Uber-achtig template; veel ervan is goed maar een deel botst met je strategische keuze "minimalist compliance".
- De **architectuurverbeteringen** (state machine, timezone helper, idempotency, retry-deeplink, IndexedDB) lossen reële pijnpunten op die we recent zagen (CH1304/ionmobiliteitplus, recente audit-trigger toevoeging).
- Een dispatch-product bouwen verandert je sales-positionering, pricing en doelmarkt. Dat is een business-beslissing, geen technische.

## 6. Voorgesteld gefaseerd plan voor Optie B

```text
Fase 1 (kern-robuustheid)
  - lib/timeUtils.ts met formatLocalISOString + start<end-guarantee
  - lib/rideStateMachine.ts (transitietabel + canTransition)
  - Refactor DriverDashboard naar service-layer src/services/rides.ts
  - Tests voor state machine + timeUtils

Fase 2 (resilience)
  - Idempotency-key in chiron-proxy (op chiron_api_calls.ritnummer+direction)
  - useRetry hook
  - IndexedDB queue (offline) ter vervanging van localStorage
  - visibilitychange session refresh

Fase 3 (operations)
  - Retry-deeplink /driver?retry=<rideId>&event=<vertrek|aankomst>
  - Banner-component met IDs voor support
  - Admin "Opnieuw versturen" knop in API Insights die deze deeplink genereert
  - Email-template uitbreiding met deeplink

Fase 4 (UX-polish, optioneel)
  - pt-safe/pb-safe audit
  - 16px input-fonts audit
  - Skeletons + Loader2 ipv blanco states
```

Elke fase is in één PR/iteratie te leveren en is op zichzelf nuttig. Stop wanneer waarde te laag wordt.

## 7. Open vragen vóór bouw

1. **Akkoord met Optie B** of toch Optie A/C?
2. Bij Optie B: gaan we **alle 4 fases** doen of stoppen na fase 1+2 (kern-fixes)?
3. Hernoemen van `chiron_api_calls` naar `ride_event_log` (generieker) of laten staan? Ik zou laten staan — naam beschrijft wat het is en migratie kost moeite zonder waarde.
4. Memory `minimalist-compliance-focus` blijft staan? (bij Optie A moet die weg)

Geef antwoord op vraag 1 en 2 en ik werk de gekozen route uit in een implementatieplan met bestandslijst per fase.
