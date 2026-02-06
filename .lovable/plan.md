
# Plan: Betere Foutafhandeling voor Wachtwoordwijziging

## ✅ STATUS: VOLTOOID

Alle wijzigingen zijn geïmplementeerd en de edge function is gedeployed.

## Probleem Analyse

Het probleem lag **NIET** bij ontbrekende speciale tekens. De werkelijke oorzaak was:

```
AuthWeakPasswordError: Password is known to be weak and easy to guess
code: "weak_password"
reasons: [ "pwned" ]
```

**Het wachtwoord kwam voor in de HaveIBeenPwned database van gelekte wachtwoorden.**

## Geïmplementeerde Oplossingen

### 1. ✅ Verbeterde Error Handling in Edge Function

`supabase/functions/update-driver-password/index.ts` updated:
- Detecteert nu `weak_password` error codes
- Controleert op `pwned` reason voor gelekte wachtwoorden
- Retourneert specifieke error codes (`pwned` of `weak`) naar de UI
- Status code gewijzigd van 500 naar 422 voor betere semantiek

### 2. ✅ Verbeterde UI Error Handling

`ChangePasswordDialog.tsx` updated:
- Toont specifieke foutmeldingen gebaseerd op error code
- `pwned`: "Dit wachtwoord is gevonden in een database van gelekte wachtwoorden."
- `weak`: "Dit wachtwoord is te zwak."

### 3. ✅ Nieuwe i18n Vertalingen

Toegevoegd aan `nl.json`, `en.json`, en `fr.json`:
- `manager.changePassword.passwordCompromised`
- `manager.changePassword.passwordTooWeak`
- `auth.resetPasswordPage.requirements.pwnedWarning`

### 4. ✅ UI Indicatie voor HaveIBeenPwned

`password-requirements.tsx` updated:
- Toont nu info-tekst onder de wachtwoord requirements
- "Wachtwoorden die voorkomen in bekende datalekken worden niet geaccepteerd."

### 5. ✅ Verbeterde Password Generator

Beide dialogen (`ChangePasswordDialog.tsx` en `GenerateCredentialsDialog.tsx`) updated:
- Nu met speciale tekens: `!@#$%&*`
- Wachtwoordlengte verhoogd van 12 naar 14 tekens
- Vermindert kans op pwned wachtwoorden

## Gewijzigde Bestanden

| Bestand | Status |
|---------|--------|
| `supabase/functions/update-driver-password/index.ts` | ✅ Updated + Deployed |
| `src/components/manager/dialogs/ChangePasswordDialog.tsx` | ✅ Updated |
| `src/components/manager/dialogs/GenerateCredentialsDialog.tsx` | ✅ Updated |
| `src/components/ui/password-requirements.tsx` | ✅ Updated |
| `src/i18n/locales/nl.json` | ✅ Updated |
| `src/i18n/locales/en.json` | ✅ Updated |
| `src/i18n/locales/fr.json` | ✅ Updated |

## Verwacht Gedrag

Na implementatie:
1. ✅ Wanneer een wachtwoord in de HaveIBeenPwned database staat, krijgt de gebruiker een duidelijke melding
2. ✅ De wachtwoord requirements tonen dat gelekte wachtwoorden niet geaccepteerd worden
3. ✅ Het is duidelijk waarom een wachtwoord wordt afgewezen
4. ✅ Gegenereerde wachtwoorden bevatten speciale tekens en zijn langer
