

## Plan: Notities bij ritten toevoegen met ERROR-status ✅ GEÏMPLEMENTEERD

### Samenvatting
Dit plan voegt de mogelijkheid toe om een notitie bij een rit te schrijven en ritten te markeren als "ERROR". Dit maakt het eenvoudig om foutieve ritten te identificeren en te documenteren.

### Wijzigingen ✅

#### 1. Database uitbreiden ✅
Twee nieuwe kolommen toegevoegd aan de `rides` tabel:
- `manager_note` (text, nullable) - Voor het opslaan van notities
- `is_error` (boolean, default false) - Om aan te geven of de rit als fout gemarkeerd is

#### 2. Nieuwe dialog component ✅
Bestand `RideNoteDialog.tsx` aangemaakt in `src/components/manager/dialogs/` met:
- Tekstveld voor de notitie
- Checkbox om de rit als ERROR te markeren
- Opslaan/Annuleren knoppen
- Mogelijkheid om bestaande notities te bewerken

#### 3. RidesTab aanpassen ✅
- Notitie-icoon toegevoegd per rit in de tabel (visuele indicator als er een notitie is)
- Klikbaar gemaakt om de dialog te openen
- Status-badge aangepast: "ERROR" tonen in rood wanneer `is_error = true`
- Interface uitgebreid met de nieuwe velden

#### 4. Vertalingen toegevoegd ✅
Nieuwe vertaalsleutels in nl.json, en.json en fr.json:
- `manager.rides.note` - "Notitie"
- `manager.rides.addNote` - "Notitie toevoegen"
- `manager.rides.editNote` - "Notitie bewerken"
- `manager.rides.markAsError` - "Markeer als fout"
- `manager.rides.error` - "ERROR"
- `manager.rides.noteSaved` - "Notitie opgeslagen"
- `manager.rides.noteError` - "Kon notitie niet opslaan"

#### 5. CSV export aanpassen ✅
De export uitgebreid met:
- Notitie-kolom
- ERROR-status in de status-kolom
