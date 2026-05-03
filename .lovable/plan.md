## Doel
Header van `RidesHistorySheet` krijgt twee visueel identieke, perfect uitgelijnde icon-buttons (refresh + close), in de groene merkkleur (`text-primary`), zonder overlap en met 40×40px hitbox.

## Probleem
- Het default `SheetContent` rendert een eigen `<SheetPrimitive.Close>` absoluut gepositioneerd (`right-4 top-4`) met een 16px witte X.
- Onze eigen refresh-knop zit in de header → twee verschillende systemen, verschillende posities, kleuren en formaten → overlap risico, geen consistentie.

## Aanpak

### 1. Default close verbergen in deze Sheet
In `src/components/driver/RidesHistorySheet.tsx` op `<SheetContent>` de class toevoegen:
```
[&>button.absolute]:hidden
```
Dit verbergt enkel de ingebouwde Radix close in deze instantie (sheet.tsx zelf blijft ongewijzigd → andere sheets niet beïnvloed).

### 2. Custom close-knop in header
Beide knoppen in één `flex items-center gap-2` container, rechts uitgelijnd. De close gebruikt `SheetClose asChild` zodat Radix sluit-gedrag behouden blijft.

```tsx
<div className="flex items-center gap-2">
  <Button
    size="icon"
    variant="ghost"
    onClick={refetch}
    aria-label={t("common.refresh")}
    className="h-10 w-10 text-primary hover:bg-primary/10"
  >
    <RefreshCw className="h-5 w-5" strokeWidth={2} />
  </Button>
  <SheetClose asChild>
    <Button
      size="icon"
      variant="ghost"
      aria-label={t("common.close")}
      className="h-10 w-10 text-primary hover:bg-primary/10"
    >
      <X className="h-5 w-5" strokeWidth={2} />
    </Button>
  </SheetClose>
</div>
```

### 3. Header layout
- `SheetHeader`: `px-4 py-3 border-b space-y-2` (padding 16px tot rand, padding-right normaal — geen `pr-14` meer nodig).
- Top-rij: `flex items-center justify-between gap-2` met `SheetTitle` links en de twee-knoppen-container rechts.

### 4. Meetbare specs
| Item | Waarde |
|---|---|
| Icon-grootte | 20px (`h-5 w-5`) |
| Stroke width | 2 (lucide default) |
| Hitbox | 40×40px (`h-10 w-10`) |
| Gap tussen knoppen | 8px (`gap-2`) |
| Padding tot container-rand | 16px (`px-4`) |
| Kleur (icon) | `text-primary` (groen merkkleur, dark-mode token) |
| Hover | `hover:bg-primary/10` |
| Active/focus | `focus-visible:ring-2 ring-ring` (Button default) |

### 5. Overlap-preventie
- Default absolute Close is verwijderd → kan nooit overlappen.
- Beide knoppen zitten in dezelfde flex-row → geen absolute positionering.
- `gap-2` garandeert 8px tussenruimte ongeacht viewport.
- Sheet `w-full sm:max-w-2xl` blijft → mobiel volledige breedte, geen wrap omdat title `truncate` kan krijgen indien nodig (toevoegen `truncate min-w-0`).

### 6. i18n
Hergebruik bestaande sleutels `common.refresh` en `common.close` (deze laatste verifiëren; indien afwezig toevoegen in `nl/en/fr.json`).

## Files
- `src/components/driver/RidesHistorySheet.tsx` (header rewrite + class op SheetContent)
- `src/i18n/locales/{nl,en,fr}.json` (alleen indien `common.close` ontbreekt)

## Niet aangepast
- `src/components/ui/sheet.tsx` blijft ongemoeid → andere sheets in app behouden hun standaard close-gedrag.
