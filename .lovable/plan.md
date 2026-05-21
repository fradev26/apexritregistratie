## Doel

De aparte `PermitSubmissionGate` stap verwijderen. Zodra de Chiron-testfase voltooid is (20 succesvolle berichten / `test_phase_completed_at` gezet), moeten de bestaande download-knoppen voor **Vervoersbewijs** en **Rittenstaat** gewoon klikbaar zijn in de Documenten-kaart. Geen bevestigingsvinkje, geen blokkade richting productie-credentials.

## Wijzigingen

1. **`src/components/manager/tabs/api/ChironTestPhase.tsx`**
   - Verwijder import + gebruik van `PermitSubmissionGate` en bijhorende `permitSubmittedAt` state/fetch.
   - Na 20 geslaagde testberichten direct `ProductionCredentialsForm` tonen (oude gedrag).

2. **`src/components/manager/tabs/ApiTab.tsx`**
   - Documenten-kaart blijft `TEST-%` ritten ophalen en wordt zichtbaar zodra `test_phase_completed_at` gezet is (of ≥20 geslaagde berichten).
   - Knoppen `Vervoersbewijs` en `Rittenstaat` zijn klikbaar zodra er testritten beschikbaar zijn — geen koppeling meer met `permit_documents_submitted_at`.

3. **`src/components/manager/tabs/api/PermitSubmissionGate.tsx`**
   - Bestand verwijderen.

4. **DB (`companies.permit_documents_submitted_at`)**
   - Kolom blijft staan (niet droppen om migratiehistoriek schoon te houden), wordt niet meer gelezen/geschreven. Indien je liever opruimt: aparte migratie die de kolom dropt.

5. **i18n**
   - `manager.permitSubmission.*` keys laten staan of opruimen — niet kritiek, mag in latere cleanup.

6. **Memory**
   - `mem://features/onboarding/permit-submission-gate` markeren als verouderd / verwijderen.

## Acceptatie

- Na voltooide testfase zijn de download-knoppen voor Vervoersbewijs en Rittenstaat onmiddellijk klikbaar en bevatten ze de data van de testritten.
- Geen bevestigingsstap meer; `ProductionCredentialsForm` verschijnt zoals voorheen direct na de testfase.
