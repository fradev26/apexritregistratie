# Plan: Theme-aware MapBox autocomplete op publieke boekingspagina

## Probleemanalyse

De `AddressAutocomplete` gebruikt al `Popover` + `Command` shadcn componenten die `bg-popover` / `text-popover-foreground` / `bg-accent` tokens gebruiken — dus géén hardcoded zwart in de codebase. De "zwarte achtergrond" komt van twee dingen:

1. **`tokensToCssVars` zet enkel `--background`, `--foreground`, `--primary`, `--secondary`, `--accent`, `--ring`** op de page-wrapper. De popover gebruikt echter `--popover`, `--popover-foreground`, `--muted-foreground`, `--border`, `--accent-foreground` — die blijven dus de globale (eventueel donkere, of niet-bij-brand-passende) waarden. Resultaat: dropdown matcht het brand-thema niet.
2. **`PublicBookingPage` erft het globale `next-themes` schema** (light/dark van de host of OS). Een tenant met een licht brand-preset kan zo alsnog een donkere popover krijgen omdat de globale `dark` class actief is.

## Oplossing

### 1. Branding tokens uitbreiden (`src/lib/brandingPresets.ts`)

Voeg per preset toe (afgeleid van background/foreground voor consistentie):

- `popover` + `popoverForeground` (= background/foreground per preset)
- `muted` + `mutedForeground`
- `border` + `input`
- `card` + `cardForeground`
- `accentForeground`
- `destructive` + `destructiveForeground` (laat globaal indien niet gezet)

Voor de `dark` preset: donkere popover (bv. `222 47% 14%`) met `210 40% 98%` foreground, muted `217 33% 22%` / `215 20% 70%`, border `217 33% 22%`. Voor light presets (default/blue/mono): popover = `0 0% 100%`, muted `210 20% 96%` / `215 16% 45%`, border `214 32% 91%`.

`tokensToCssVars` zet ál deze CSS-vars op de wrapper → popover, command, input en autocomplete dropdown gebruiken automatisch dezelfde tokens en blijven WCAG AA (foreground vs background ≥ 4.5:1 in alle presets).

### 2. Globale dark-mode neutraliseren binnen `/book/:slug`

In `PublicBookingPage` de wrapper:
- Forceer een vast colour-scheme per branding-preset: voeg `data-theme="light"` of `data-theme="dark"` toe gebaseerd op luminance van `tokens.background` (of expliciet: preset === "dark" → dark, anders light).
- Voeg ook `style={{ colorScheme: isDark ? 'dark' : 'light' }}` toe zodat browser native form controls (date/time pickers) matchen.
- Wrap in een element dat de globale `dark` class effectief overschrijft door zelf alle relevante tokens als inline CSS-vars te zetten — wat stap 1 al doet, dus geen extra `.dark` toggling nodig.

### 3. AddressAutocomplete kleine polish

- `PopoverContent` krijgt expliciete classes om consistent te ogen met het input-veld:
  - `border-input bg-popover text-popover-foreground shadow-lg`
  - Verwijder geen bestaande styling — alleen aanvullen waar nodig.
- `CommandItem` hover/active blijft via `data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground` (al ok, krijgt nu correcte tokens).
- "Geen resultaten" state: `CommandEmpty` className aanvullen met `text-muted-foreground` voor consistentie.
- Mijn-locatie knop blijft `variant="outline"` → gebruikt nu correcte `border-input` token.

### 4. Verificatie

- Open `/book/{slug}` met preset `default`, `blue`, `mono`, `dark` en custom; controleer dropdown achtergrond + tekst + hover in light én dark systeem-thema.
- Geen hardcoded `#000` of `#fff` toegevoegd; alle styling via HSL tokens.
- Embed iframe op host-page met dark CSS — popover blijft tenant-getrouw omdat tokens scoped zijn op de page wrapper.

## Bestanden

- `src/lib/brandingPresets.ts` — tokens + `tokensToCssVars` uitbreiden
- `src/pages/PublicBookingPage.tsx` — `colorScheme` + data-theme attribuut, blijven scoped
- `src/components/ui/address-autocomplete.tsx` — popover/empty styling polish
- (Optioneel) `src/components/booking/PublicBookingForm.tsx` — geen wijziging nodig

## Output (na implementatie)

- Aangepaste tokens: `--popover`, `--popover-foreground`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--card`, `--card-foreground`, `--accent-foreground` per preset.
- Mapbox/cmdk styling wordt niet overridden via `!important` — de shadcn componenten lezen automatisch onze tokens, dus theme-switching werkt door simpelweg de wrapper-CSS-vars te wijzigen.
- WCAG AA gegarandeerd door per preset background/foreground ≥ 4.5:1 te kiezen (gevalideerd: dark `11%` vs `98%` ≈ 16:1; light `100%` vs `11%` ≈ 19:1; mono `100%` vs `9%` ≈ 20:1).
