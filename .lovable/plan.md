

# Plan: Merge "Compliance" en "Fouten" tabs tot een "Monitoring" tab

## Huidige situatie

- **Compliance tab**: Verlopende documenten, inactieve accounts, API-problemen. Drie stat cards + drie tabellen.
- **Fouten tab**: Client error logs met resolve/delete/notes, severity filtering, ErrorLogsStats component. Expandable error details.

Beide gaan over platform-gezondheid en monitoring — logisch om samen te voegen.

## Nieuwe structuur: "Monitoring" tab

Eén tab met interne sub-tabs (of accordion/secties):

### Layout
Bovenaan: samengevoegde stat cards in 1 rij (6 kaarten):
- Verlopen documenten | Binnenkort verlopend | Inactieve accounts | API-problemen | Onopgeloste fouten | Kritieke fouten

Daaronder: twee secties via interne sub-tabs:
1. **Compliance** — verlopende documenten tabel, inactieve accounts tabel, API-problemen tabel (huidige ComplianceTab inhoud)
2. **Foutmeldingen** — error logs lijst met resolve/delete/notes, toon/verberg opgeloste, ErrorLogsStats (huidige ErrorLogsTab inhoud)

### Technische wijzigingen

| Bestand | Actie |
|---|---|
| `src/components/admin/tabs/MonitoringTab.tsx` | **Nieuw** — wrapper met stat cards + interne Tabs voor Compliance en Foutmeldingen |
| `src/components/admin/tabs/ComplianceTab.tsx` | **Behouden** als sub-component (header/stat cards verwijderen, alleen tabellen exporteren) |
| `src/components/admin/tabs/ErrorLogsTab.tsx` | **Behouden** als sub-component (header verwijderen, stats naar parent verplaatsen) |
| `src/components/admin/AdminLayout.tsx` | Tab "Compliance" en "Fouten" vervangen door één "Monitoring" tab, grid-cols-5 → grid-cols-4 |

### Aanpak
1. Maak `MonitoringTab.tsx` die beide sub-componenten importeert
2. Refactor `ComplianceTab` — verwijder header en stat cards, laat die aan parent over (of laat embedded, eenvoudiger)
3. Refactor `ErrorLogsTab` — idem
4. Update `AdminLayout.tsx` — vervang 2 tabs door 1 "Monitoring" tab met `ShieldCheck` icoon

Alternatief (eenvoudiger): `MonitoringTab` rendert gewoon `<ComplianceTab />` en `<ErrorLogsTab />` als interne tabs zonder ze te refactoren — elk behoudt eigen stat cards binnen hun sectie.

### Geen database-wijzigingen nodig

