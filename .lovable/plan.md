
# Plan: Betere Foutafhandeling voor Wachtwoordwijziging

## Probleem Analyse

Na onderzoek van de edge function logs blijkt het probleem **NIET** te liggen bij ontbrekende speciale tekens. De werkelijke oorzaak is:

```
AuthWeakPasswordError: Password is known to be weak and easy to guess
code: "weak_password"
reasons: [ "pwned" ]
```

**Het wachtwoord komt voor in de HaveIBeenPwned database van gelekte wachtwoorden.**

Supabase's "Leaked Password Protection" is actief (wat goed is voor security), maar de foutmelding die naar de gebruiker gaat is te generiek ("Failed to update password").

## Huidige Situatie

| Component | Huidige Gedrag |
|-----------|----------------|
| Edge Function | Vangt error op, logt details, maar stuurt generieke "Failed to update password" |
| UI | Toont "Kon wachtwoord niet wijzigen" zonder specifieke reden |
| Gebruiker | Denkt dat er iets mis is met de wachtwoordvereisten |

## Oplossing

### 1. Verbeterde Error Handling in Edge Function

Update `supabase/functions/update-driver-password/index.ts` om specifieke Supabase Auth errors door te geven:

```text
Huidige code (regel 128-134):
if (updateError) {
  console.error('Password update error:', updateError);
  return new Response(
    JSON.stringify({ error: 'Failed to update password' }),
    { status: 500, ... }
  );
}

Nieuwe code:
if (updateError) {
  console.error('Password update error:', updateError);
  
  // Check for specific error types
  let errorMessage = 'Failed to update password';
  let errorCode = 'unknown';
  
  if (updateError.code === 'weak_password') {
    if (updateError.reasons?.includes('pwned')) {
      errorMessage = 'password_compromised';
      errorCode = 'pwned';
    } else {
      errorMessage = 'password_too_weak';
      errorCode = 'weak';
    }
  }
  
  return new Response(
    JSON.stringify({ error: errorMessage, code: errorCode }),
    { status: 422, ... }
  );
}
```

### 2. Verbeterde UI Error Handling

Update `ChangePasswordDialog.tsx` om specifieke foutmeldingen te tonen:

```typescript
// In handleSubmit, na ontvangst van response:
if (data?.error) {
  if (data.code === 'pwned') {
    toast.error(t('manager.changePassword.passwordCompromised'));
  } else if (data.code === 'weak') {
    toast.error(t('manager.changePassword.passwordTooWeak'));
  } else {
    toast.error(data.error);
  }
  return;
}
```

### 3. Nieuwe i18n Vertalingen

| Taal | Key | Tekst |
|------|-----|-------|
| NL | `manager.changePassword.passwordCompromised` | "Dit wachtwoord is gevonden in een database van gelekte wachtwoorden. Kies een ander wachtwoord." |
| NL | `manager.changePassword.passwordTooWeak` | "Dit wachtwoord is te zwak. Kies een sterker wachtwoord." |
| EN | `manager.changePassword.passwordCompromised` | "This password was found in a database of leaked passwords. Please choose a different one." |
| EN | `manager.changePassword.passwordTooWeak` | "This password is too weak. Please choose a stronger password." |
| FR | `manager.changePassword.passwordCompromised` | "Ce mot de passe a ete trouve dans une base de donnees de mots de passe compromis. Veuillez en choisir un autre." |
| FR | `manager.changePassword.passwordTooWeak` | "Ce mot de passe est trop faible. Veuillez en choisir un plus fort." |

### 4. UI Indicatie voor HaveIBeenPwned

Voeg een kleine info-tekst toe onder de wachtwoord requirements:

```text
Password Requirements:
✓ 8+ tekens
✓ Hoofdletter
✓ Kleine letter
✓ Cijfer

ℹ️ Wachtwoorden die voorkomen in bekende datalekken worden niet geaccepteerd.
```

## Bestanden te Wijzigen

| Bestand | Wijziging |
|---------|-----------|
| `supabase/functions/update-driver-password/index.ts` | Betere error parsing en specifieke error codes |
| `src/components/manager/dialogs/ChangePasswordDialog.tsx` | Handle specifieke error codes |
| `src/components/ui/password-requirements.tsx` | Voeg pwned warning info toe |
| `src/i18n/locales/nl.json` | Nieuwe vertalingen |
| `src/i18n/locales/en.json` | Nieuwe vertalingen |
| `src/i18n/locales/fr.json` | Nieuwe vertalingen |

## Verwacht Resultaat

Na implementatie:
1. Wanneer een wachtwoord in de HaveIBeenPwned database staat, krijgt de gebruiker een duidelijke melding
2. De wachtwoord requirements tonen dat gelekte wachtwoorden niet geaccepteerd worden
3. Het is duidelijk waarom een wachtwoord wordt afgewezen

## Bonus: Password Generator Verbetering

De huidige password generator op regel 56-62 in `ChangePasswordDialog.tsx` genereert wachtwoorden zonder speciale tekens. Om de kans op "pwned" wachtwoorden te verkleinen, kunnen we de generator verbeteren:

```typescript
// Huidige generator (geen speciale tekens):
const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

// Verbeterde generator (met speciale tekens):
const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*';
```

Dit maakt gegenereerde wachtwoorden sterker en vermindert de kans dat ze in de HaveIBeenPwned database voorkomen.
