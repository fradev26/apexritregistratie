

## Plan: Detectie van foutief actieve ritten door reload-errors

### Probleem
Wanneer de driver app crasht of herlaadt tijdens een actieve rit, gaat de localStorage-state (`apex_active_trip`) verloren maar blijft de rit in de database op status `vertrek` staan. Deze "zombie-ritten" worden nooit afgesloten.

### Oplossing — twee lagen

#### 1. Driver App: Herstel of markeer verloren ritten bij login

**`src/hooks/useActiveTrip.ts`**
- Bij het laden, als er GEEN localStorage trip is, controleer de database op ritten met `chiron_status = 'vertrek'` voor deze driver
- Als zo'n rit bestaat en < 8 uur oud is: **hervat** de trip (zet terug in localStorage)
- Als zo'n rit bestaat en > 8 uur oud is: **markeer als error** in de database (`is_error = true`, `manager_note = 'Automatisch gedetecteerd: rit niet correct afgesloten (reload/crash)'`)
- Toon een toast aan de chauffeur: "Een vorige rit is hervat" of "Een vorige rit kon niet worden afgesloten en is als fout gemarkeerd"

**`src/hooks/useActiveTrip.ts`** interface uitbreiden:
- Nieuwe parameter `driverId` en `companyId` nodig voor de DB-query
- Nieuwe functie `checkOrphanedRides` die bij mount wordt aangeroepen

**`src/components/driver/DriverDashboard.tsx`**
- Geef `driverId` en `companyId` door aan `useActiveTrip`

#### 2. Manager Dashboard: Waarschuwing voor langlopende ritten

**`src/components/manager/tabs/RidesTab.tsx`**
- Bij ritten met status `vertrek` die ouder zijn dan 4 uur: toon een oranje `⚠️ Mogelijk vast` badge naast de bestaande status-badge
- Voeg een waarschuwingskaart toe bovenaan de stats wanneer er >= 1 vastgelopen ritten zijn, met een knop om ze allemaal als error te markeren

### Vertalingen toevoegen

**`nl.json` / `en.json` / `fr.json`** onder `driver` en `manager.rides`:
- `driver.tripResumed`: "Vorige rit hervat"
- `driver.tripAutoFailed`: "Een vorige rit is automatisch als fout gemarkeerd"
- `manager.rides.possiblyStuck`: "Mogelijk vast"
- `manager.rides.stuckRidesWarning`: "{{count}} rit(ten) langer dan 4 uur actief"
- `manager.rides.markAllStuckAsError`: "Markeer als fout"

### Technische details
- Threshold voor hervatten: 8 uur (taxi-rit duurt normaal max enkele uren)
- Threshold voor manager-waarschuwing: 4 uur
- De orphan check draait alleen bij mount van DriverDashboard, niet continu
- Geen database migratie nodig — hergebruikt bestaande `is_error` en `manager_note` kolommen

