# Annuleerwizard stap 4: geen horizontale overflow

## Oorzaak
- `DialogContent` is een CSS-grid (`grid w-full max-w-lg`). Grid-kinderen hebben standaard `min-width: auto`: ze krimpen niet onder hun inhoudsbreedte.
- De footer is in de wizard geforceerd op `flex-row` (ook op mobiel) en de knoppen hebben uit de basis-`Button` `whitespace-nowrap`. In stap 4 staan "Terug" + "Behoud mijn abonnement" + "Ja, definitief annuleren (5)" op één niet-brekende rij, breder dan 512 px min padding.
- Die rij rekt de grid-kolom op. Alle andere rijen, ook de waarschuwingskaart, krijgen die bredere kolom. Daardoor loopt de kaart rechts uit het venster en wordt de tekst afgesneden. `overflow-y-auto` maakt van overflow-x ook `auto`, dus het venster scrolt horizontaal en de titel schuift mee naar links.

## Wijzigingen (alleen `src/components/manager/subscription/CancelSubscriptionWizard.tsx`)
1. `DialogContent`: `max-w-lg max-h-[90vh] overflow-y-auto` wordt `w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0`. Met `min-w-0` mogen de grid-kinderen krimpen, en `overflow-x-hidden` is een vangnet. De breedte blijft `max-w-lg`, want met een brekende knoppenrij is meer breedte niet nodig.
2. Waarschuwingskaart (stap 4) en de lijsten: `break-words` toevoegen (`min-w-0` op de kaart), zodat lange woorden afbreken.
3. `DialogFooter`: `flex-row gap-2 sm:justify-between` wordt `flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-between sm:space-x-0`.
   - De linker wrapper (Terug) krijgt `flex sm:block`, en Terug krijgt `w-full sm:w-auto`.
   - De rechter wrapper `flex gap-2` wordt `flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end`.
   - Op elke knop komen de klassen `w-full sm:w-auto whitespace-normal h-auto min-h-10 text-center`, zodat een lange tekst afbreekt in plaats van te overlopen. Op mobiel staat de rode knop bovenaan, volledig breed.
4. Niets anders wijzigt: teksten, stappen, aftelling, `handleFinalCancel` en de aanroep van `cancel-subscription` blijven gelijk. `ui/dialog.tsx` blijft ook ongemoeid.

## Controle
- De bestaande `CancelSubscriptionWizard.test.tsx` moet ongewijzigd slagen.
- Een kleine extra test: in stap 4 bevat de dialoog `overflow-x-hidden`, en de footer bevat `flex-col-reverse` en `sm:flex-wrap`. Dat is een klasse-controle, want jsdom meet geen layout.
- Visueel met Playwright op 1470×900 en 360×800: ik open de wizard tot stap 4 en controleer dat `scrollWidth <= clientWidth` voor de dialoog, en dat de bounding box van "Ja, definitief annuleren" binnen de dialoog valt. Ik maak ook een screenshot.
