## Doel
Zorgen dat een admin in preview-modus de testfase altijd kan resetten zodra die voltooid is, zonder afhankelijk te zijn van een verborgen of indirecte stap in de wizard.

## Wat er misgaat
De resetlogica bestaat al, maar de knop zit alleen in `ChironTestPhase`. In de huidige flow kan de UI intussen op `Stap 1` blijven staan, terwijl de resetactie alleen zichtbaar is in de `testing/production`-weergave. Daardoor lijkt het alsof de reset niet bestaat, ook al is de backendtoegang inmiddels deels geregeld.

De screenshot bevestigt dat scenario:
- de onboarding-status bovenaan zegt dat de testfase voltooid is
- de stepper toont een voltooide flow
- maar de inhoud staat op `Stap 1: Chiron TEST Credentials`
- in die state is er geen resetknop zichtbaar

## Plan
1. **Resetactie losmaken van alleen `ChironTestPhase`**
   - De resetknop op een vaste, altijd zichtbare plek tonen binnen `ApiTab` wanneer de testfase voltooid is.
   - Dit wordt een duidelijke CTA in de samenvatting boven de wizard of in de credentialskaart, zodat admin hem ook ziet als `Stap 1` actief is.

2. **UI-state van wizard robuust maken**
   - De actieve stap synchroniseren met de echte fase, zodat de API-tab niet onbedoeld op `credentials` blijft hangen wanneer `currentPhase` al `production` is.
   - Alleen handmatig terugschakelen toestaan als dat functioneel zin heeft, zonder kritieke acties zoals reset te verbergen.

3. **Admin-preview expliciet meenemen**
   - `ApiTab` en/of `ChironTestPhase` uitbreiden zodat admin-preview dezelfde resetactie gebruikt als managers.
   - Controleren dat admin-preview geen aparte renderpad heeft dat de reset-UI overslaat.

4. **Voltooide status + reset samen tonen**
   - In de voltooide testfase een compacte statusbalk of alert tonen met:
     - testfase voltooid
     - documenten beschikbaar
     - reset testfase
   - Zo is de reset niet langer verstopt achter stapnavigatie.

5. **Valideren in admin-preview**
   - Verifiëren dat bij een bedrijf met voltooide testfase de resetknop zichtbaar is:
     - direct bij openen van de API-tab
     - ook nadat je naar `Stap 1` klikt
     - ook in admin preview banner-context

## Technische details
- Betrokken bestanden:
  - `src/components/manager/tabs/ApiTab.tsx`
  - `src/components/manager/tabs/api/ChironTestPhase.tsx`
  - mogelijk `src/hooks/useChironTestPhase.ts`
- Geen nieuwe backendstructuur nodig voor deze fix als de bestaande RLS-migratie correct werkt.
- Als tijdens validatie blijkt dat admin nog steeds geen reset kan uitvoeren ondanks zichtbare knop, volgt een tweede check op de query/update path in `useChironTestPhase`.

## Verwacht resultaat
Na implementatie ziet admin in preview-modus altijd een resetknop zodra de testfase voltooid is, ongeacht welke wizardstap zichtbaar is.