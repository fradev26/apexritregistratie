Verwijder horizontale scroll uit de admin bedrijventabel (`CompaniesTab.tsx`):

1. Vervang `overflow-x-auto` door `w-full` op de tabel-container.
2. Verberg minder essentiële kolommen responsively met `hidden md:/lg:/xl:table-cell`:
   - "Voertuigen" → hidden lg
   - "Onboarding" → hidden md
   - "V/C/R" → hidden xl
   - "Geregistreerd" → hidden lg
3. Geef de overgebleven kolommen vaste smalle breedtes zodat de tabel op ~1000px past.
4. Verwijder het notitie-icoontje uit de Acties-kolom (behoud alleen "Details" en "Verwijderen").
5. Maak de verificatie-select smaller (`w-[130px]` in plaats van `w-[140px]`).
6. Pas de bijbehorende `<TableCell>`-rijen aan met dezelfde responsive/hidden classes als de headers.