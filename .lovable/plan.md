## Doel
Gebruikers kunnen in één poging een geldig wachtwoord aanmaken. Geen verborgen regels, geen generieke fouten, 100% match tussen frontend en backend.

## Huidige regels (worden NIET gewijzigd)
- Min. 8 tekens
- 1 hoofdletter
- 1 kleine letter
- 1 cijfer
- Supabase Leaked Password Protection (HIBP) actief — gelekte wachtwoorden worden geweigerd

Géén speciaal teken vereist (bevestigd).

## Probleemanalyse
1. `ManagerLoginScreen` registratieformulier toont **geen** checklist — gebruiker raadt de regels.
2. `PasswordRequirements` component bestaat al, maar wordt enkel gebruikt op `ResetPasswordPage`.
3. HIBP-rejection geeft een generieke "Invalid password" terug — voelt als verborgen regel.
4. Submit-knop is altijd actief; fout verschijnt pas ná klik.
5. Geen aria-live → niet duidelijk voor screenreaders / mobile.

## Wijzigingen

### 1. Centrale validator (`src/lib/passwordValidation.ts`, nieuw)
- Exporteert `PASSWORD_RULES` array (key + test-functie) — single source of truth.
- `validatePassword(pwd)` → `{ valid: boolean, failedKey: string | null }`.
- `isPasswordValid(pwd)` → boolean.
- `mapAuthErrorToKey(error)` → vertaalt Supabase auth errors naar i18n-keys: `weak_password`, `pwned` (HIBP), `same_password`, `generic`.

### 2. `PasswordRequirements` component refactor
- Importeert regels uit centrale validator (geen duplicatie).
- Voegt `aria-live="polite"` toe op de checklist.
- HIBP-regel zichtbaar maken als **info-item** (niet als checkbox die je kunt afvinken), met tekst: "Mag niet voorkomen in bekende datalekken (gecontroleerd bij submit)".
- Mobile: groter tap-/leesgebied (text-sm i.p.v. text-xs, betere spacing).

### 3. `ManagerLoginScreen` — registratieformulier
- `<PasswordRequirements password={regData.password} />` onder password-input.
- Submit-knop `disabled` zolang `isPasswordValid(regData.password) === false` of voorwaarden niet voldaan — knop blijft zichtbaar maar uitgegrijsd (guiding, not blocking).
- Tooltip/helper-text op de disabled knop: "Vul een geldig wachtwoord in".
- Vervang `setRegError(t('auth.resetPasswordPage.validation.minLength'))` door specifieke key via `validatePassword(...).failedKey`.

### 4. `ResetPasswordPage`
- Vervang lokale `validatePassword` door centrale variant.
- Submit-knop disabled bij invalid password of mismatch.
- Catch HIBP-error van `supabase.auth.updateUser` via `mapAuthErrorToKey` → toon `auth.resetPasswordPage.validation.pwned`.

### 5. i18n (nl/en/fr)
Nieuwe keys onder `auth.resetPasswordPage.validation`:
- `pwned` — "Dit wachtwoord komt voor in bekende datalekken. Kies een ander."
- `weakPassword` — "Wachtwoord voldoet niet aan de eisen."
- `genericAuthError` — fallback.

Bestaande `minLength` / `uppercase` / `lowercase` / `digit` keys blijven.

### 6. Edge functions — alignment check
Geen wijzigingen nodig; regels matchen al:
- `create-manager-user`: regex `^.{8,}$` met Aa/0-9 ✓
- `create-driver-user`: zod `.min(8)` + zelfde regex ✓
- `update-driver-password`: zelfde foutboodschap

Wel: edge-function foutmeldingen mappen naar dezelfde i18n-keys client-side via `mapAuthErrorToKey`.

### 7. Tests
- `src/lib/__tests__/passwordValidation.test.ts`: dekt alle 4 regels + `mapAuthErrorToKey` cases (pwned, same_password, generic).

## Out of scope
- Speciaal-teken vereiste (bewust afgewezen).
- HIBP uitschakelen.
- Wachtwoord-generator changes (al 14 chars random — voldoet ruim).

## Acceptatie
- Alle 3 schermen (Manager register, Reset password, eventuele toekomstige) tonen identieke live checklist.
- Submit-knop is disabled tot wachtwoord geldig is.
- HIBP-rejection toont expliciete melding, niet "Invalid password".
- Paste werkt (input `onChange` triggert validator zoals normaal).
- Werkt op mobile viewport (765px en kleiner).
