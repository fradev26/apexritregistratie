

# Plan: Dynamisch Demo Ritten Systeem

## Overzicht

We gaan een geautomatiseerd systeem bouwen dat dagelijks demo ritten toevoegt aan het Demo Taxi BV account, zodat de teller op de homepage groeit. Wanneer echte bedrijven meer ritten registreren dan het demo account, zullen de demo ritten geleidelijk afnemen.

## Werking

```text
+---------------------+     Elk uur     +------------------------+
|    pg_cron job      | --------------> |  simulate-demo-rides   |
+---------------------+                 +------------------------+
                                                   |
                                                   v
                                        +------------------------+
                                        | 1. Tel demo ritten     |
                                        | 2. Tel echte ritten    |
                                        | 3. Bepaal actie:       |
                                        |    - Toevoegen         |
                                        |    - Verwijderen       |
                                        |    - Niets doen        |
                                        +------------------------+
                                                   |
                                                   v
                                        +------------------------+
                                        | Update rides tabel     |
                                        +------------------------+
```

## Logica

### Scenario's

| Situatie | Actie | Beschrijving |
|----------|-------|--------------|
| Demo > Echte ritten | Toevoegen | Voeg 2-5 ritten per uur toe (48-120/dag) |
| Demo < Echte ritten | Verwijderen | Verwijder 1-3 oude demo ritten per uur |
| Demo ~ Echte ritten | Balanceren | Lichte toename of gelijkblijvend |

### Spreiding over de dag

De ritten worden realistisch gespreid:
- Piekuren (07:00-09:00, 17:00-19:00): Meer ritten
- Nachturen (02:00-06:00): Minder ritten
- Overige uren: Gemiddeld

## Implementatie

### Stap 1: Nieuwe Edge Function

Maak een nieuwe edge function `simulate-demo-rides`:

**Bestand:** `supabase/functions/simulate-demo-rides/index.ts`

```typescript
// Functie die:
// 1. Demo company ID ophaalt (hardcoded: 4925e17e-2642-41b0-9a0f-687a753c922e)
// 2. Telt: demo ritten vs echte ritten (alle non-demo companies)
// 3. Bepaalt hoeveel ritten toe te voegen/verwijderen
// 4. Voert de actie uit met realistische data
// 5. Logt de actie voor monitoring
```

Belangrijke kenmerken:
- Gebruikt bestaande drivers en vehicles van demo account
- Genereert realistische Belgische locaties
- Variabele kosten en afstanden
- Unieke ritnummers
- Kiest willekeurig actieve chauffeurs en voertuigen

### Stap 2: Config.toml Update

**Bestand:** `supabase/config.toml`

Voeg toe:
```toml
[functions.simulate-demo-rides]
verify_jwt = false
```

### Stap 3: Database Cron Job

Voeg een pg_cron job toe die elk uur de edge function aanroept:

```sql
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule job
SELECT cron.schedule(
  'simulate-demo-rides-hourly',
  '0 * * * *',  -- Elk uur op minuut 0
  $$
  SELECT net.http_post(
    url:='https://sbehsnndszeamowstrya.supabase.co/functions/v1/simulate-demo-rides',
    headers:='{"Authorization": "Bearer <anon_key>", "Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);
```

## Edge Function Logica (Details)

### Ritten Toevoegen

Wanneer demo ritten domineren, voeg per uur toe:
- 2-5 ritten (afhankelijk van het uur)
- Piekuren: 4-5 ritten
- Nachturen: 1-2 ritten
- Overig: 2-3 ritten

### Ritten Verwijderen

Wanneer echte ritten groter worden:
- Verwijder 1-3 oudste demo ritten per uur
- Alleen ritten ouder dan 30 dagen
- Stop met verwijderen als demo < 1000 ritten

### Balancering

Target ratio: Demo ritten = 1.5x echte ritten (met max/min grenzen)
- Min demo ritten: 1000 (voor credibiliteit)
- Max demo ritten: 100.000 (realistisch)

## Verwacht Resultaat

| Periode | Gedrag |
|---------|--------|
| Nu (alleen demo) | +50-120 ritten per dag |
| Eerste echte klant | Demo blijft groeien, maar trager |
| Echte > Demo | Demo neemt af met ~20-50 per dag |
| Balans bereikt | Stabiele groei samen met echte data |

## Bestanden om te maken/wijzigen

| Bestand | Actie |
|---------|-------|
| `supabase/functions/simulate-demo-rides/index.ts` | Nieuw |
| `supabase/config.toml` | Update |
| Database (via SQL insert) | pg_cron job |

## Technische Details

### Edge Function Structuur

```typescript
Deno.serve(async (req) => {
  // 1. CORS handling
  // 2. Supabase client met service role
  // 3. Tel demo vs echte ritten
  // 4. Bepaal actie (add/remove/nothing)
  // 5. Voer actie uit
  // 6. Log resultaat
  // 7. Return response
});
```

### Rit Generatie

Elke gegenereerde rit bevat:
- `company_id`: Demo company
- `driver_id`: Random uit demo drivers
- `vehicle_id`: Gekoppeld aan driver via assignment
- `ritnummer`: "APEX-YYYY-XXXX" formaat
- `start_time` / `end_time`: Realistische tijden
- `start_lat/lng`, `end_lat/lng`: Belgische steden
- `distance`: 3-35 km
- `cost`: €8-65 (realistisch)
- `chiron_status`: 'aankomst'

