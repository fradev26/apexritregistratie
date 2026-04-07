

# Plan: Merge "Registraties" en "Bedrijven" tabs tot één "Bedrijven" tab

## Huidige situatie

Er zijn twee aparte tabs in het Admin Dashboard die overlappende data tonen:

- **Registraties tab** (`RegistrationsTab.tsx`): Toont bedrijven uit de `companies` tabel (via `useCompanyMonitoring` hook), gefilterd op de laatste 30 dagen. Biedt verificatiestatus-beheer (Nieuw/Geverifieerd/Probleem), KBO-link, admin-notities, en API-status badges. Heeft 3 stat cards (Nieuw, Geverifieerd, Geflagd).

- **Bedrijven tab** (`CompaniesTab.tsx`): Toont alle bedrijven met voertuig/chauffeur/ritten-counts, onboarding-voortgang, status, API-koppeling, detail-dialog met Chiron test phase, onboarding preview, en bedrijf-verwijdering (dubbele bevestiging).

Beide tabs gebruiken dezelfde `companies` tabel, dezelfde zoekfunctionaliteit, en tonen grotendeels dezelfde bedrijfsdata.

## Wat verandert

Eén nieuwe "Bedrijven" tab die alle functionaliteit combineert:

### 1. Samengevoegde data-hook
- Eén query die alle velden ophaalt: bedrijfsinfo, verificatiestatus, admin_notes, voertuig/chauffeur/ritten-counts, API-status
- Vervangt zowel `useCompanyMonitoring` als de inline query in `CompaniesTab`

### 2. Samengevoegde stat cards (1 rij, 5-6 kaarten)
- Totaal bedrijven | Actief | Met API | Onboarding voltooid | Nieuw (30d) | Geflagd

### 3. Eén tabel met alle kolommen
- Bedrijf (naam + KBO-link)
- Status (active/draft/suspended)
- Verificatie (Nieuw/Geverifieerd/Probleem — inline dropdown)
- Onboarding (progress bar)
- API
- Voertuigen / Chauffeurs / Ritten
- Acties: Details-knop, Notities-knop, Verwijder-knop

### 4. Detail-dialog behoudt alles uit CompaniesTab
- Bedrijfsinfo, onboarding progress, stats, Chiron test phase, onboarding preview, verwijder-actie

### 5. Notities-dialog blijft beschikbaar (uit RegistrationsTab)

### 6. Filter/sort opties
- Bestaande zoekbalk
- Optioneel: filter-dropdown op verificatiestatus of "alleen recent"

## Technische wijzigingen

| Bestand | Actie |
|---|---|
| `src/components/admin/tabs/CompaniesTab.tsx` | Herschrijven: merge alle functionaliteit van beide tabs |
| `src/components/admin/tabs/RegistrationsTab.tsx` | Verwijderen |
| `src/hooks/useCompanyMonitoring.ts` | Verwijderen (logica verplaatst naar CompaniesTab inline query) |
| `src/components/admin/AdminLayout.tsx` | Tab "Registraties" verwijderen, TabsList van 6 → 5 kolommen |

## Geen database-wijzigingen nodig
Beide tabs lezen dezelfde `companies` tabel. Alle velden (admin_verification_status, admin_notes, etc.) bestaan al.

