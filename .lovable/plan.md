
De gebruiker wil dat het aanmaken van een account betrouwbaarder wordt door wachtwoord-vereisten duidelijk te tonen. Er bestaat al een `PasswordRequirements` component (`src/components/ui/password-requirements.tsx`) die exact toont wat nodig is: 8 tekens, hoofdletter, kleine letter, cijfer, plus een waarschuwing over gelekte wachtwoorden.

Ik moet uitzoeken waar accounts worden aangemaakt / wachtwoorden worden ingesteld zonder dit component. Kandidaten:
- `RegistrationForm.tsx` (onboarding/manager signup)
- `ResetPasswordPage.tsx` (waarschijnlijk al OK)
- `ForgotPasswordPage.tsx`
- `GenerateCredentialsDialog.tsx` / `ChangePasswordDialog.tsx` (managers die wachtwoorden voor drivers zetten)
- `DriverLoginScreen.tsx` (login, geen signup — niet nodig)
- `CrmLogin.tsx` (login, geen signup)

Ik ga eerst de relevante bestanden inspecteren om te bepalen waar `PasswordRequirements` ontbreekt en of inline-hint bestaat.

## Plan: Wachtwoord-vereisten verduidelijken bij account-creatie

### Doel
Verhoog de slaagkans bij wachtwoord-creatie door overal waar een nieuw wachtwoord wordt ingesteld een live, visuele checklist te tonen met de vereisten: minimaal 8 tekens, 1 hoofdletter, 1 kleine letter, 1 cijfer.

### Aanpak
Hergebruik het bestaande `PasswordRequirements` component (`src/components/ui/password-requirements.tsx`) — dat toont al precies de juiste vier regels met groene/grijze checkmarks die live updaten terwijl de gebruiker typt.

### Wijzigingen

**1. Registratieformulier (`src/components/onboarding/RegistrationForm.tsx`)**
- Plaats `<PasswordRequirements password={password} />` direct onder het wachtwoord-veld zodat nieuwe managers tijdens signup zien wat geldig is.

**2. Manager wachtwoord-wijzig dialog (`src/components/manager/dialogs/ChangePasswordDialog.tsx`)**
- Voeg het component toe onder het "nieuw wachtwoord" veld.

**3. Driver-credentials genereren (`src/components/manager/dialogs/GenerateCredentialsDialog.tsx`)**
- Toon de vereisten als de manager handmatig een wachtwoord intypt (niet bij auto-generate).

**4. Wachtwoord-vergeten / reset flow**
- `ResetPasswordPage.tsx`: controleren — voegen indien nog niet aanwezig.
- `ForgotPasswordPage.tsx`: alleen e-mail, geen wachtwoord — geen wijziging nodig.

**5. Tekst-verduidelijking in placeholder/label**
- Update de wachtwoord-input placeholder/helper waar nuttig naar "Min. 8 tekens, 1 hoofdletter, 1 cijfer" zodat de eis al zichtbaar is vóór de gebruiker begint te typen.

**6. Vertalingen controleren**
- Zorg dat `auth.resetPasswordPage.requirements.*` keys bestaan in NL/EN/FR. Indien een taal ontbreekt, aanvullen.

### Niet wijzigen
- Driver/Manager/CRM **login**-schermen (geen account-creatie, geen vereisten nodig).
- De server-side validatie blijft zoals ze is (8+ tekens, hoofdletter, kleine letter, cijfer in `update-driver-password` edge function) — die is al consistent met wat we tonen.

### Resultaat
Op elk punt waar een wachtwoord wordt aangemaakt of gewijzigd ziet de gebruiker een live checklist die groen wordt naarmate aan de regels wordt voldaan, plus de discrete waarschuwing over gelekte wachtwoorden. Dit elimineert de meest voorkomende oorzaak van mislukte signups.
