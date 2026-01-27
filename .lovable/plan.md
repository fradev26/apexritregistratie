

# Automatische Vertaalcontrole Toevoegen

## Doel

Een geautomatiseerde test toevoegen die alle vertaalbestanden vergelijkt en waarschuwt wanneer:
- Sleutels ontbreken in één of meerdere talen
- Duplicaat namespaces bestaan (zoals eerder geïdentificeerd)
- Sleutelstructuren niet overeenkomen tussen talen

## Aanpak

We maken een Vitest test bestand dat automatisch draait bij elke test run (`npm run test`). Dit geeft ontwikkelaars directe feedback over ontbrekende vertalingen.

## Te Maken Bestanden

### 1. `src/i18n/__tests__/translations.test.ts`

Nieuwe test die:
- Alle locale JSON bestanden inlaadt (nl, en, fr)
- Recursief alle sleutels extraheert met hun volledige pad (bijv. `common.loading`)
- Vergelijkt welke sleutels ontbreken per taal
- Controleert op duplicaat top-level namespaces
- Duidelijke foutmeldingen geeft met exacte locatie van ontbrekende vertalingen

```text
Test Output Voorbeeld:

✓ should have identical structure across all languages
✗ should not have duplicate namespaces
  → nl.json: Duplicaat namespace gevonden: "footer" (regel 640 en 1621)
  → en.json: Duplicaat namespace gevonden: "footer" (regel 640 en 1621)
  → fr.json: Duplicaat namespace gevonden: "footer" (regel 640 en 1621)

✗ should have all keys present in every language
  → Missing in FR: hero.newBadge
  → Missing in EN: pricing.trialNote
```

## Technische Details

| Aspect | Implementatie |
|--------|---------------|
| Test Framework | Vitest (reeds geconfigureerd) |
| Locale Bestanden | Direct import van JSON bestanden |
| Sleutel Extractie | Recursieve functie die geneste objecten platmaakt |
| Vergelijking | Set-based difference voor efficientie |
| Duplicaat Detectie | Aparte JSON parser die duplicaten detecteert |

## Functies in de Test

```text
getAllKeys(obj, prefix)     → Haalt alle sleutels recursief op
findMissingKeys(base, compare) → Vindt ontbrekende sleutels
checkDuplicateNamespaces(json) → Detecteert duplicaat top-level keys
```

## Voordelen

1. **Preventief**: Detecteert problemen voordat ze in productie komen
2. **Geautomatiseerd**: Draait automatisch bij `npm run test`
3. **Specifiek**: Geeft exacte locatie van ontbrekende sleutels
4. **Onderhoudbaar**: Geen extra dependencies nodig

## Verwacht Resultaat

Na implementatie zal de test direct de eerder gedetecteerde duplicaat footer namespaces rapporteren, waardoor het probleem expliciet wordt en gefixed kan worden.

