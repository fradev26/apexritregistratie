

# Plan: Manager Wachtwoordbeheer & @frades.be Speciale Flow

## Overzicht

Dit plan implementeert twee functionaliteiten:
1. **Managers kunnen wachtwoorden van hun chauffeurs wijzigen** via het Personnel dashboard
2. **Speciale reset flow voor @frades.be emails**: Wanneer een chauffeur met een @frades.be email op "wachtwoord vergeten" klikt, ontvangt taxi@frades.be de nieuwe inloggegevens

---

## 1. Manager Wachtwoord Wijzigen

### Huidige Situatie
- Managers kunnen alleen **nieuwe** credentials aanmaken voor chauffeurs zonder `user_id`
- Er is geen optie om wachtwoorden te wijzigen voor bestaande chauffeurs
- De "Verstuur Email" knop stuurt alleen een reset link naar de chauffeur zelf

### Oplossing

#### A. Nieuwe Edge Function: `update-driver-password`

| Aspect | Details |
|--------|---------|
| Endpoint | `supabase/functions/update-driver-password/index.ts` |
| Authenticatie | Alleen managers mogen dit aanroepen (verificatie via JWT) |
| Werking | Gebruikt `auth.admin.updateUserById({ password })` |

```text
Input:
{
  driverId: string    // Driver record ID
  newPassword: string // Nieuw wachtwoord
}

Output:
{
  success: boolean
  emailSent?: boolean
}
```

**Security Checks:**
1. Verifieer dat de aanroeper een `company_manager` is
2. Verifieer dat de driver bij dezelfde company hoort
3. Valideer wachtwoord sterkte (min 8 chars, uppercase, lowercase, digit)
4. Log de actie in `admin_activity_log`

#### B. Nieuw Component: `ChangePasswordDialog.tsx`

Vergelijkbaar met `GenerateCredentialsDialog`, maar voor bestaande chauffeurs:

```text
┌─────────────────────────────────────────────────────────────┐
│  🔐 Wachtwoord Wijzigen                                     │
│                                                             │
│  Chauffeur: Jan Janssen                                     │
│  Email: jan@company.be                                      │
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐
│  │ Nieuw wachtwoord: [____________] [Genereer]             │
│  └─────────────────────────────────────────────────────────┘
│                                                             │
│  Password requirements: ✓ 8+ chars ✓ Uppercase ✓ Number    │
│                                                             │
│  ☐ Stuur nieuwe inloggegevens naar chauffeur               │
│                                                             │
│                              [Annuleren] [Wachtwoord Wijzigen] │
└─────────────────────────────────────────────────────────────┘
```

#### C. UI Update: `PersonnelSection.tsx`

Voeg een "Wachtwoord Wijzigen" knop toe voor chauffeurs met `user_id`:

```text
Huidige buttons voor chauffeur met login:
[Verstuur Email] [✏️ Edit] [🗑️ Delete]

Nieuwe buttons:
[🔑 Wachtwoord Wijzigen] [📧 Verstuur Email] [✏️] [🗑️]
```

---

## 2. Speciale @frades.be Flow

### Logica

Wanneer een chauffeur met een `@frades.be` email op "Wachtwoord vergeten" klikt:
1. Genereer automatisch een nieuw veilig wachtwoord
2. Update het wachtwoord in Supabase Auth
3. Stuur de **nieuwe inloggegevens** naar `taxi@frades.be` (niet naar de chauffeur)
4. Toon een aangepaste bevestiging aan de gebruiker

### Implementatie

#### A. Nieuwe Edge Function: `reset-frades-password`

```text
Input:
{
  email: string  // Het @frades.be email adres
}

Stappen:
1. Verifieer dat email eindigt op @frades.be
2. Zoek de gebruiker op in auth.users
3. Genereer een random veilig wachtwoord
4. Update wachtwoord via auth.admin.updateUserById
5. Stuur email naar taxi@frades.be met credentials
6. Return success

Output:
{
  success: boolean
  message: string
}
```

#### B. Update `ForgotPasswordPage.tsx`

Voeg speciale handling toe voor @frades.be:

```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  
  // Check for @frades.be domain
  if (email.toLowerCase().endsWith('@frades.be')) {
    // Special flow: call edge function
    const { data, error } = await supabase.functions.invoke('reset-frades-password', {
      body: { email }
    });
    
    if (!error) {
      setFradesSuccess(true); // Show special success message
    }
    return;
  }
  
  // Standard Supabase reset flow for other emails
  await supabase.auth.resetPasswordForEmail(email, { ... });
};
```

#### C. Aangepaste Success Message voor @frades.be

```text
┌─────────────────────────────────────────────────────────────┐
│                     ✓ Verzoek Verwerkt                      │
│                                                             │
│  Uw wachtwoord is gereset.                                  │
│                                                             │
│  De nieuwe inloggegevens zijn verstuurd naar uw             │
│  werkgever (taxi@frades.be). Neem contact op met            │
│  uw manager voor uw nieuwe wachtwoord.                      │
│                                                             │
│  [← Terug naar login]                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## Technische Implementatie

### Nieuwe Bestanden

| Bestand | Beschrijving |
|---------|--------------|
| `supabase/functions/update-driver-password/index.ts` | Manager kan wachtwoord wijzigen |
| `supabase/functions/reset-frades-password/index.ts` | Speciale @frades.be reset flow |
| `src/components/manager/dialogs/ChangePasswordDialog.tsx` | UI voor wachtwoord wijzigen |

### Te Wijzigen Bestanden

| Bestand | Wijzigingen |
|---------|-------------|
| `src/components/manager/tabs/PersonnelSection.tsx` | Voeg "Wachtwoord Wijzigen" knop toe |
| `src/pages/ForgotPasswordPage.tsx` | Voeg @frades.be detectie en speciale flow toe |
| `src/i18n/locales/nl.json` | Nieuwe vertalingen |
| `src/i18n/locales/en.json` | Nieuwe vertalingen |
| `src/i18n/locales/fr.json` | Nieuwe vertalingen |
| `supabase/config.toml` | Registreer nieuwe edge functions |

---

## Edge Function: update-driver-password

```typescript
// Pseudo-code structuur

1. Parse en valideer input (driverId, newPassword)
2. Verifieer JWT en haal user op
3. Check: heeft user de 'company_manager' rol?
4. Haal driver op en check: hoort bij manager's company?
5. Haal driver's user_id op
6. Update wachtwoord: auth.admin.updateUserById(userId, { password })
7. Optioneel: stuur email met nieuwe credentials
8. Log actie in admin_activity_log
9. Return success
```

---

## Edge Function: reset-frades-password

```typescript
// Pseudo-code structuur

1. Parse input (email)
2. Valideer: eindigt email op @frades.be?
3. Zoek gebruiker: auth.admin.listUsers({ email })
4. Als geen gebruiker gevonden: return success (security)
5. Genereer random wachtwoord (12 chars, alphanumeric)
6. Update: auth.admin.updateUserById(userId, { password })
7. Stuur email naar taxi@frades.be met:
   - Chauffeur naam (uit drivers tabel)
   - Email adres
   - Nieuw wachtwoord
8. Return success
```

---

## Email Template: Frades Password Reset

```html
Subject: APEX Tracker - Nieuw wachtwoord voor [chauffeur_naam]

Beste Taxi Frades,

Een chauffeur heeft een wachtwoord reset aangevraagd.

Chauffeur: [naam]
Email: [email]
Nieuw wachtwoord: [password]

De chauffeur kan inloggen via: https://apextracker.be/driver

Met vriendelijke groet,
APEX Tracker
```

---

## i18n Updates

### Nederlands (nl.json)

```json
{
  "manager": {
    "personnel": {
      "changePassword": "Wachtwoord Wijzigen",
      "passwordChanged": "Wachtwoord succesvol gewijzigd"
    },
    "changePassword": {
      "title": "Wachtwoord Wijzigen",
      "description": "Stel een nieuw wachtwoord in voor {name}",
      "newPassword": "Nieuw wachtwoord",
      "sendEmail": "Stuur nieuwe inloggegevens naar chauffeur",
      "changing": "Bezig met wijzigen...",
      "change": "Wachtwoord Wijzigen"
    }
  },
  "auth": {
    "forgotPasswordPage": {
      "fradesSuccess": {
        "title": "Verzoek Verwerkt",
        "message": "Uw wachtwoord is gereset. De nieuwe inloggegevens zijn verstuurd naar uw werkgever (taxi@frades.be). Neem contact op met uw manager voor uw nieuwe wachtwoord."
      }
    }
  }
}
```

---

## Security Overwegingen

| Aspect | Implementatie |
|--------|---------------|
| **Manager Autorisatie** | JWT verificatie + company_id check in edge function |
| **Wachtwoord Sterkte** | Zod validatie: min 8 chars, uppercase, lowercase, digit |
| **Audit Trail** | Alle password changes worden gelogd in admin_activity_log |
| **Rate Limiting** | Bestaande rate limits op edge functions |
| **Email Security** | @frades.be emails gaan alleen naar taxi@frades.be |

---

## Implementatie Volgorde

1. **Stap 1**: Maak `update-driver-password` edge function
2. **Stap 2**: Maak `ChangePasswordDialog.tsx` component
3. **Stap 3**: Update `PersonnelSection.tsx` met nieuwe knop
4. **Stap 4**: Maak `reset-frades-password` edge function
5. **Stap 5**: Update `ForgotPasswordPage.tsx` met @frades.be detectie
6. **Stap 6**: Voeg i18n vertalingen toe
7. **Stap 7**: Update `supabase/config.toml`

---

## Geschatte Omvang

| Onderdeel | Bestanden | Complexiteit |
|-----------|-----------|--------------|
| Edge functions | 2 | Medium |
| UI componenten | 1 nieuw + 2 updates | Laag-Medium |
| i18n updates | 3 | Laag |
| Config update | 1 | Laag |
| **Totaal** | ~9 bestanden | |

