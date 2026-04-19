

## Doel
Eén consistent **"API"** label in de admin bedrijven-tabel met 3 kleuren (groen / geel / rood) op basis van de werkelijke API-status van het bedrijf.

## Status-logica

| Status | Label | Kleur | Voorwaarde |
|---|---|---|---|
| **Volledig** | API | 🟢 Groen | Active credential bestaat (`is_active=true`, provider=`chiron`), `environment='production'`, `test_phase_completed_at IS NOT NULL`, en `rides_count > 0` |
| **Gedeeltelijk** | API | 🟡 Geel | Active credential bestaat maar minstens één van: `environment='test'`, geen `test_phase_completed_at`, of `rides_count = 0` |
| **Geen** | API | 🔴 Rood | Geen actieve credential gevonden |

Deze logica is volledig af te leiden uit bestaande velden — **geen nieuwe DB-kolom nodig**.

## Implementatie (1 bestand)

**`src/components/admin/tabs/CompaniesTab.tsx`**

1. Vervang `has_api: boolean` door `api_status: 'full' | 'partial' | 'none'` in `Company` interface.
2. In de query op regel 124: vervang de `select('id')` door `select('id, environment, test_phase_completed_at')` zodat we de richtige status kunnen bepalen.
3. Voeg helper toe:
   ```ts
   function computeApiStatus(cred, ridesCount): 'full'|'partial'|'none' {
     if (!cred) return 'none';
     if (cred.environment === 'production' && cred.test_phase_completed_at && ridesCount > 0) return 'full';
     return 'partial';
   }
   ```
4. Vervang het cell-blok op regels 512-521 door één `<Badge>`-component met dezelfde styling als `getStatusBadge` / `getVerificationBadge`:
   - Groen: `bg-green-500/10 text-green-600 border-green-500/20` + `CheckCircle` icoon
   - Geel: `bg-yellow-500/10 text-yellow-600 border-yellow-500/20` + `Clock` icoon
   - Rood: `bg-red-500/10 text-red-600 border-red-500/20` + `XCircle` icoon
   - Tekst altijd: **"API"**
   - Tooltip via `title` met uitleg ("Volledige integratie" / "Gedeeltelijk: nog geen ritten" / etc.)
5. Update de stat-card "Met API" (regel 395) naar tellen op `api_status === 'full'` en hernoem naar **"API volledig"**. Voeg evt. een tweede regel "(+N gedeeltelijk)" toe.

## Validatie
- Alle 5 zichtbare bedrijven controleren in de UI:
  - Demo Taxi BV / Frades BV / Ionmobiliteitplus → groen verwacht (production + ritten)
  - Vitacore Proxy → geel/rood (Stap 1/4 onboarding)
  - Rijo Francisco → rood (geen Plug icoon = geen API)
- Edge case: handmatig 1 record op `environment=test` zetten via DB → moet geel worden.

## Wat ik NIET doe
- Geen migratie / nieuwe kolom — bestaande velden volstaan.
- Geen wijziging aan andere tabs/views.

