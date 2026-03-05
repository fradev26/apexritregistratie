

## Plan: Annuleer-functie toevoegen aan Driver App

### Probleem
Een actieve rit zit vast in localStorage (624+ uur actief). De enige manier om een rit te beëindigen is via "Stop", wat een Chiron aankomst-melding verstuurt. Als dat faalt (bv. netwerk/API fout), zit de chauffeur vast. Er is geen annuleer-optie.

### Oplossing
Een **"Annuleer rit"** knop toevoegen die:
1. De lokale trip-state opruimt (localStorage)
2. De rit in de database markeert als `geannuleerd` (nieuwe chiron_status)
3. **Geen** Chiron API-call doet (de rit wordt niet doorgestuurd als aankomst)
4. Een bevestigingsdialoog toont om per ongeluk annuleren te voorkomen

### Technische wijzigingen

**1. `src/components/driver/DriverDashboard.tsx`**
- Nieuwe `handleCancel` functie: toont bevestigingsdialoog, bij bevestiging update de ride in DB met `chiron_status: 'geannuleerd'`, roept `endTrip()` aan
- Klein annuleer-icoon/knop onder de gauge (bv. `X` of `Ban` icon), alleen zichtbaar als er een actieve rit is
- AlertDialog importeren voor bevestiging ("Weet je zeker dat je deze rit wilt annuleren? De rit wordt niet naar Chiron verzonden.")

**2. `src/i18n/locales/nl.json`, `en.json`, `fr.json`**
- Vertalingen toevoegen: `driver.cancelTrip`, `driver.cancelConfirmTitle`, `driver.cancelConfirmDescription`, `driver.tripCancelled`

**3. `src/components/manager/tabs/RidesTab.tsx`**
- De `getChironStatusBadge` functie bijwerken om `geannuleerd` status te tonen (grijze/oranje badge)

**4. `src/hooks/useManagerDashboardStats.ts`**
- Geannuleerde ritten uitsluiten uit de statistieken (worden al gefilterd op `aankomst`/`completed`, dus minimale impact)

### UI-ontwerp
- Kleine tekstlink of icon-button **onder** de gauge-knop, alleen zichtbaar bij actieve rit
- Stijl: subtiel, `text-muted-foreground`, zodat het niet per ongeluk wordt ingedrukt
- AlertDialog bevestiging vereist voordat de annulering doorgaat

