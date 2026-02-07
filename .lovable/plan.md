

## Plan: Notities bij ritten toevoegen met ERROR-status

### Samenvatting
Dit plan voegt de mogelijkheid toe om een notitie bij een rit te schrijven en ritten te markeren als "ERROR". Dit maakt het eenvoudig om foutieve ritten te identificeren en te documenteren.

### Wijzigingen

#### 1. Database uitbreiden
Twee nieuwe kolommen toevoegen aan de `rides` tabel:
- `manager_note` (text, nullable) - Voor het opslaan van notities
- `is_error` (boolean, default false) - Om aan te geven of de rit als fout gemarkeerd is

#### 2. Nieuwe dialog component
Een nieuw bestand `RideNoteDialog.tsx` aanmaken in `src/components/manager/dialogs/` met:
- Tekstveld voor de notitie
- Checkbox om de rit als ERROR te markeren
- Opslaan/Annuleren knoppen
- Mogelijkheid om bestaande notities te bewerken

#### 3. RidesTab aanpassen
- Notitie-icoon toevoegen per rit in de tabel (visuele indicator als er een notitie is)
- Klikbaar maken om de dialog te openen
- Status-badge aanpassen: "ERROR" tonen in rood wanneer `is_error = true`
- Interface uitbreiden met de nieuwe velden

#### 4. Vertalingen toevoegen
Nieuwe vertaalsleutels in nl.json, en.json en fr.json:
- `manager.rides.note` - "Notitie"
- `manager.rides.addNote` - "Notitie toevoegen"
- `manager.rides.editNote` - "Notitie bewerken"
- `manager.rides.markAsError` - "Markeer als fout"
- `manager.rides.error` - "ERROR"
- `manager.rides.noteSaved` - "Notitie opgeslagen"
- `manager.rides.noteError` - "Kon notitie niet opslaan"

#### 5. CSV export aanpassen
De export uitbreiden met:
- Notitie-kolom
- ERROR-status in de status-kolom

### Visueel ontwerp

```text
Ritten Tabel (aangepast):
+------------+----------+----------+-------+-------+----------+--------+----------+-------+
| Ritnummer  | Chauffeur| Voertuig | Start | Einde | Afstand  | Bedrag | Status   | Actie |
+------------+----------+----------+-------+-------+----------+--------+----------+-------+
| RIT-001    | Jan      | 1-ABC    | 08:30 | 09:15 | 12.5 km  | €35.50 | Voltooid | [📝]  |
| RIT-002    | Piet     | 1-DEF    | 10:00 | 10:30 | 8.2 km   | €22.00 | ERROR    | [📝*] |
+------------+----------+----------+-------+-------+----------+--------+----------+-------+

* = heeft notitie
```

### Technische Details

**Database Migratie SQL:**
```sql
ALTER TABLE public.rides 
ADD COLUMN manager_note text,
ADD COLUMN is_error boolean DEFAULT false;
```

**Ride Interface uitbreiden:**
```typescript
interface Ride {
  // bestaande velden...
  manager_note: string | null;
  is_error: boolean;
}
```

**Status Badge Logica:**
```typescript
const getChironStatusBadge = (status: string | null, isError: boolean) => {
  if (isError) {
    return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">ERROR</Badge>;
  }
  // bestaande logica...
};
```

