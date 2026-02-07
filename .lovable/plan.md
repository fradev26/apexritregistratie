
## Plan: Verbeterde Foutafhandeling in handleStart - Database Validatie

### Huidge Situatie Analyse

De huidge `handleStart` functie in `DriverDashboard.tsx` (regels 69-148) volgt deze flow:

1. **GPS ophalen** (regels 70-81) → met error handling
2. **Payload bouwen en naar Chiron sturen** (regels 83-98)
3. **Database insert uitvoeren** (regels 104-132) → **ENKEL console.error bij error**
4. **Trip starten in localStorage** (regels 134-142)
5. **Succes toast tonen** (regel 144)

### Huidge Probleem

**Het kritieke gat**: Als de database insert faalt (regel 106-122), wordt:
- Een error gelogd naar console (regel 125)
- Maar de rit wordt toch gestart in localStorage (regel 134)
- De chauffeur ziet een succes-melding (regel 144)

Dit betekent dat als het database insert later faalt, de `chiron-proxy` geen vertrekgegevens kan vinden → `getDepartureData()` faalt → DEPARTURE_DATA_MISSING fout → rit kan niet afgerond worden.

### Proposed Oplossing

**Stap 1: Expliciet Database Insert Validatie**

Voeg validatie toe die controleert of de database insert succesvol was:
- If database insert slaagt: `rideId` wordt gezet, rit start normaal
- If database insert faalt: Show error toast "Database niet beschikbaar", prevent trip start

**Stap 2: Fout Recovery Logica**

Als database offline is, bieden we twee opties:
1. **Standaard**: Verhinder start en toon duidelijke fout
2. **Optioneel**: Zet een fallback state zodat chauffeur later kan herstarten

**Stap 3: Vertaalsleutels Toevoegen**

Nieuwe translations nodig in `src/i18n/locales/`:
- `driver.databaseError` → "Database niet beschikbaar. Controleer uw internetverbinding."
- `driver.tripStartWarning` → "Waarschuwing: Rit kan niet worden opgeslagen"

### Technische Implementatie

#### 1. Wijzig `handleStart` in DriverDashboard.tsx

De huidge logica (regels 100-147):
```typescript
if (result.success) {
  let rideId: string | undefined;
  
  // Save ride to database if we have the required IDs
  if (config.driverId && config.vehicleId && config.companyId) {
    try {
      const { data: ride, error } = await supabase
        .from('rides')
        .insert({...})
        .select('id')
        .single();
      
      if (error) {
        console.error('Failed to save ride to database:', error);
        // <- HIER GAAT HET FOUT: GEEN VALIDATIE
      } else {
        rideId = ride.id;
      }
    } catch (dbError) {
      console.error('Database error saving ride:', dbError);
      // <- HIER OOK: GEEN VALIDATIE
    }
  }
  
  startTrip({...});
  toast.success(...);
}
```

Wordt aangepast naar:
```typescript
if (result.success) {
  let rideId: string | undefined;
  let dbError: Error | null = null;
  
  if (config.driverId && config.vehicleId && config.companyId) {
    try {
      const { data: ride, error } = await supabase
        .from('rides')
        .insert({...})
        .select('id')
        .single();
      
      if (error) {
        dbError = new Error(`Database error: ${error.message}`);
      } else if (ride?.id) {
        rideId = ride.id;
      } else {
        dbError = new Error('No ride ID returned from database');
      }
    } catch (err) {
      dbError = err instanceof Error ? err : new Error('Unknown database error');
    }
  }
  
  // Check if database insert is critical
  if (!rideId && config.driverId && config.vehicleId && config.companyId) {
    // Database insert was required but failed
    console.error('[handleStart] Database save failed:', dbError);
    toast.error(t('driver.databaseError'));
    return; // <- STOP: Dont start the trip
  }
  
  startTrip({...});
  toast.success(...);
} else {
  toast.error(result.error || t('driver.tripStartError'));
}
```

#### 2. Vertaalsleutels Toevoegen

In `src/i18n/locales/nl.json`, `fr.json`, `en.json`:
```json
{
  "driver": {
    ...
    "databaseError": "Database niet beschikbaar. Controleer uw internetverbinding.",
    "tripStarted": "Rit gestart",
    ...
  }
}
```

### Bestanden te Wijzigen

| Bestand | Wijziging | Reden |
|---------|-----------|-------|
| `src/components/driver/DriverDashboard.tsx` | Update `handleStart` functie (regels 100-147) | Voeg database insert validatie toe |
| `src/i18n/locales/nl.json` | Voeg `driver.databaseError` toe | Vertaling voor Nederlands |
| `src/i18n/locales/fr.json` | Voeg `driver.databaseError` toe | Vertaling voor Frans |
| `src/i18n/locales/en.json` | Voeg `driver.databaseError` toe | Vertaling voor Engels |

### Voordelen

✅ **Vroege foutdetectie**: Database errors worden onmiddellijk gedetecteerd
✅ **Betere UX**: Duidelijke feedback aan chauffeur in plaats van stilte
✅ **Chiron-proof**: Verhindert incomplete ritten die later "DEPARTURE_DATA_MISSING" geven
✅ **Maintainable**: Code is duidelijker over wat er gebeurt
✅ **Lokalisatie**: Vertaalsleutels voor alle talen

### Testing

Na implementatie testen:
1. Normale start: Database beschikbaar → succes toast
2. Database offline: Duidelijke error toast, rit start niet
3. GPS probleem: Bestaande error handling (geen wijziging)
4. Chiron offline: Bestaande offline handling (geen wijziging)

