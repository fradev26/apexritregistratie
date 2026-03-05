
## Plan: Vereenvoudiging Applicatie - Verwijderen Kosten/Afstand/Omzet Weergaves

### Samenvatting

De applicatie wordt maximaal vereenvoudigd door alle onnodige velden te verwijderen:
- **Kostprijs** en **afstand** worden niet meer gevraagd aan chauffeurs
- **Omzet/revenue** wordt niet meer getoond in het manager dashboard
- De Chiron-registratie blijft werken (kostprijs/afstand zijn optioneel)

### Wat Wordt Verwijderd

| Component | Huidige Functie | Actie |
|-----------|-----------------|-------|
| `CostInputModal.tsx` | Vraagt kostprijs + afstand | **VERWIJDEREN** (heel bestand) |
| `src/lib/pricing.ts` | Prijsberekening | **VERWIJDEREN** (niet meer nodig) |
| `RevenueChart.tsx` | Dagelijkse omzet grafiek | **VERWIJDEREN** (heel bestand) |
| `MonthlyRevenueChart.tsx` | Maandelijkse omzet grafiek | **VERWIJDEREN** (heel bestand) |

### Wat Wordt Aangepast

#### 1. Driver App - Directe Rit Beëindiging

**DriverDashboard.tsx**
- Verwijder `CostInputModal` import en gebruik
- `handleStop()` beëindigt rit direct (geen modal meer)
- Verstuur naar Chiron zonder kostprijs/afstand
- Update database zonder cost/distance velden

#### 2. Trip Bevestiging - Vereenvoudigd

**TripConfirmationModal.tsx**
- Verwijder kostprijs weergave
- Verwijder afstand weergave
- Behoud: ritnummer, tijden, duur

#### 3. Manager Dashboard Home - Alleen Ritten

**DashboardHomeTab.tsx**
- Verwijder revenue cards (week/maand/jaar omzet)
- Verwijder RevenueChart en MonthlyRevenueChart
- Behoud: totaal ritten, ritten vandaag, actieve ritten
- Vereenvoudig DriverLeaderboard (alleen ritten telling, geen omzet)

#### 4. Driver Leaderboard - Alleen Ritten

**DriverLeaderboard.tsx**
- Verwijder `totalRevenue` weergave
- Sorteer alleen op aantal ritten

#### 5. Ritten Overzicht - Minimaal

**RidesTab.tsx**
- Verwijder kolommen: "Afstand" en "Bedrag"
- Verwijder stats cards: weekomzet, maandomzet
- Behoud: ritnummer, chauffeur, voertuig, start/eind tijd, status

#### 6. Dashboard Stats Hook

**useManagerDashboardStats.ts**
- Verwijder alle revenue-gerelateerde queries
- Verwijder `dailyRevenue` en `monthlyRevenue` arrays
- Vereenvoudig `driverLeaderboard` (geen omzet meer)

### Nieuwe Flow voor Chauffeur

```text
HUIDIGE FLOW:
[START] → Timer loopt → [STOP] → CostInputModal → [BEVESTIG] → Confirmation

NIEUWE FLOW (VEREENVOUDIGD):
[START] → Timer loopt → [STOP] → Confirmation (minimaal)
```

### Bestanden Overzicht

**Te Verwijderen:**
- `src/components/CostInputModal.tsx`
- `src/lib/pricing.ts`
- `src/components/manager/dashboard/charts/RevenueChart.tsx`
- `src/components/manager/dashboard/charts/MonthlyRevenueChart.tsx`

**Te Wijzigen:**
- `src/components/driver/DriverDashboard.tsx`
- `src/components/driver/TripConfirmationModal.tsx`
- `src/components/manager/dashboard/tabs/DashboardHomeTab.tsx`
- `src/components/manager/dashboard/charts/DriverLeaderboard.tsx`
- `src/components/manager/tabs/RidesTab.tsx`
- `src/hooks/useManagerDashboardStats.ts`
- `src/i18n/locales/nl.json` (verwijder ongebruikte keys)
- `src/i18n/locales/fr.json`
- `src/i18n/locales/en.json`

### Technische Details

#### DriverDashboard.tsx - Nieuwe handleStop()

```typescript
const handleStop = async () => {
  if (!activeTrip || !currentPosition) return;
  
  const now = new Date();
  const payload: ChironTaxiritRequest = {
    ritnummer: activeTrip.ritnummer,
    status: 'aankomst',
    nummerplaatVoertuig: config.nummerplaat,
    bestuurderspasnummer: config.bestuurderspasnummer,
    kboNummerExploitant: config.kboNummer,
    aankomsttijdstip: now.toISOString(),
    aankomstpuntLengtegraad: currentPosition.longitude,
    aankomstpuntBreedtegraad: currentPosition.latitude,
    companyId: config.companyId,
    // Geen kostprijs of afstand meer
  };
  
  const result = await sendChironRequest(payload, isOnline);
  
  if (result.success) {
    // Update database zonder cost/distance
    if (activeTrip.rideId) {
      await supabase
        .from('rides')
        .update({
          end_time: now.toISOString(),
          end_lat: currentPosition.latitude,
          end_lng: currentPosition.longitude,
          chiron_status: 'aankomst',
        })
        .eq('id', activeTrip.rideId);
    }
    
    // Toon bevestiging
    setConfirmationData({
      ritnummer: activeTrip.ritnummer,
      startTime: activeTrip.startTime,
      endTime: now.toISOString(),
    });
    
    endTrip();
    setShowConfirmationModal(true);
    toast.success(t('driver.tripEnded'));
  }
};
```

#### Database Impact

De `cost` en `distance` kolommen in de `rides` tabel blijven bestaan maar worden niet meer ingevuld. Dit is backwards-compatible en vereist geen migratie.

### Voordelen

- Chauffeurs hoeven geen gegevens meer in te voeren
- Snellere rit-afronding (geen modal)
- Simpeler manager dashboard
- Minder onderhoud nodig
- Focus op wat Chiron nodig heeft (enkel locatie + tijd)

### Geen Impact Op

- Chiron API integratie (kostprijs/afstand waren al optioneel)
- Database schema (kolommen blijven, worden niet ingevuld)
- Bestaande ritten in database (historische data blijft)
