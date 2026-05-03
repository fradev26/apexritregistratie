## Vrachtbrief-knop voor inspectie

Op basis van de screenshot toon ik een knop **linksonder** (mirror van de bestaande "+" FAB rechtsonder) die een **Vrachtbrief**-dialoog opent met de huidige rit-staat — leesbaar voor controleurs/politie.

### Wijzigingen

**1. Nieuwe component `src/components/driver/WaybillDialog.tsx`**
Dialog met de exacte structuur uit de screenshot:
- Bedrijfsnaam als hoofdtitel (bv. "FRADES")
- Sectie **Trip Information**: Fare (prijs)
- Sectie **Trip**: Trip # (ritnummer), Time, Passenger Name, From, To
- Sectie **Driver**: Name, License Plate #, Passenger Capacity (4 — vast voor taxi)

Gebruikt bestaande shadcn `Dialog` + `ScrollArea`. Pure design tokens (border, muted, card).

**2. Update `src/components/driver/DispatchDashboard.tsx`**
- Nieuwe FAB linksonder (`fixed bottom-... left-6`) met `FileText`-icoon (Lucide), spiegel-styling van de bestaande "+" knop maar in `bg-secondary`/`bg-muted` zodat het visueel ondergeschikt blijft aan de primaire actie.
- State `waybillOpen`. Toont actieve rit: eerste rit in `myRides` met status `started` of `arrived`, anders eerste `assigned` rit, anders niets (lege state).
- Knop blijft altijd zichtbaar (chauffeur kan ze onder controle ook tappen wanneer er geen actieve rit is — dan toont de dialog "geen actieve rit").

**3. i18n keys** in `nl.json` / `en.json` / `fr.json` onder `driver.waybill.*`:
`title, tripInformation, fare, trip, tripNumber, time, passengerName, from, to, driver, name, licensePlate, passengerCapacity, noActiveRide, openWaybill` (aria-label).

### Technisch

- Geen DB-wijzigingen nodig — alle data zit al in `DriverRide` + `DriverConfig`.
- Tijdsformattering via `Intl.DateTimeFormat(i18n.language)` voor lokalisatie (NL/EN/FR).
- Layout-conflict met FAB rechts: niet van toepassing (linksonder vs rechtsonder).
- Safe-area: `bottom-[calc(1.5rem+env(safe-area-inset-bottom))]` zoals bestaande FAB.
