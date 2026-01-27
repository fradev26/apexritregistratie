
# Manager Login Registratie + Driver Login Verduidelijking

## Overzicht

Er worden twee verbeteringen doorgevoerd aan de login pagina's:

1. **Manager Login**: Registratiemogelijkheid toevoegen zodat nieuwe managers direct een account kunnen aanmaken met wachtwoord
2. **Driver Login**: Duidelijke melding dat alleen managers inloggegevens kunnen aanmaken voor chauffeurs

---

## Manager Login Pagina

### Huidige situatie
De manager login pagina (`ManagerLoginScreen.tsx`) biedt alleen een login formulier met een "Wachtwoord vergeten?" link. Nieuwe managers moeten via de homepage registreren en dan een password reset flow doorlopen.

### Nieuwe situatie
De pagina krijgt twee modi: **Login** en **Registreren** met tabs om te wisselen.

```text
DESKTOP/MOBILE LAYOUT:
┌──────────────────────────────────────────┐
│                APEX Tracker              │
│          Manager Dashboard               │
│                                          │
│   [ Inloggen ]  [ Registreren ]          │
│   ─────────────────────────────          │
│                                          │
│   ┌────────────────────────────┐         │
│   │  REGISTREREN TAB:          │         │
│   │                            │         │
│   │  Bedrijfsnaam *            │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  KBO-nummer *              │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  BTW-nummer                │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  Uw naam *                 │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  E-mail *                  │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  Telefoon                  │         │
│   │  [___________________]     │         │
│   │                            │         │
│   │  Wachtwoord *              │         │
│   │  [___________________]     │         │
│   │  (Min 8 tekens, hoofdletter, │       │
│   │   kleine letter, cijfer)   │         │
│   │                            │         │
│   │  ☐ Ik ga akkoord...        │         │
│   │                            │         │
│   │  [ Account aanmaken ]      │         │
│   │                            │         │
│   │  🔒 Veilige SSL-verbinding │         │
│   └────────────────────────────┘         │
└──────────────────────────────────────────┘
```

### Technische Wijzigingen

**1. `src/components/manager/ManagerLoginScreen.tsx`**
- Voeg een `activeTab` state toe ('login' | 'register')
- Integreer `Tabs` component voor wisselen tussen login en registratie
- Login tab: bestaande functionaliteit behouden
- Register tab: inline registratieformulier met password veld

**2. Backend: `supabase/functions/create-manager-user/index.ts`**
- Uitbreiden met optioneel `password` veld in de schema
- Als password meegegeven wordt: gebruiker aanmaken MET wachtwoord
- Geen password reset link nodig als wachtwoord al ingesteld is

**3. i18n uitbreidingen (`nl.json`, `en.json`, `fr.json`)**
- `auth.manager.registerTitle`: "Account aanmaken"
- `auth.manager.registerSubtitle`: "Maak een manager account aan"
- `auth.manager.registerButton`: "Account aanmaken"
- `auth.manager.tabLogin`: "Inloggen"
- `auth.manager.tabRegister`: "Registreren"
- Password requirement labels

---

## Driver Login Pagina

### Huidige situatie
De driver login pagina toont alleen een login formulier zonder uitleg over hoe chauffeurs een account krijgen.

### Nieuwe situatie
Een informatie-banner wordt toegevoegd onder het login formulier die uitlegt dat managers de inloggegevens aanmaken.

```text
DRIVER LOGIN:
┌──────────────────────────────────────────┐
│                APEX Tracker              │
│              Chauffeur App               │
│                                          │
│   E-mail                                 │
│   [___________________]                  │
│                                          │
│   Wachtwoord        Wachtwoord vergeten? │
│   [___________________]                  │
│                                          │
│   [ Inloggen ]                           │
│                                          │
│  ╔════════════════════════════════════╗  │
│  ║  ℹ️ Nog geen inloggegevens?         ║  │
│  ║                                    ║  │
│  ║  Chauffeur accounts worden         ║  │
│  ║  aangemaakt door uw manager.       ║  │
│  ║                                    ║  │
│  ║  Neem contact op met uw            ║  │
│  ║  bedrijfsbeheerder voor toegang.   ║  │
│  ╚════════════════════════════════════╝  │
└──────────────────────────────────────────┘
```

### Technische Wijzigingen

**1. `src/components/driver/DriverLoginScreen.tsx`**
- Voeg een info-box toe onder het login formulier
- Gebruik `Alert` component met `info` variant
- Icoon: `Info` van lucide-react
- Duidelijke, vriendelijke tekst

**2. i18n uitbreidingen (`nl.json`, `en.json`, `fr.json`)**
- `auth.driver.noAccountTitle`: "Nog geen inloggegevens?"
- `auth.driver.noAccountMessage`: "Chauffeur accounts worden aangemaakt door uw manager. Neem contact op met uw bedrijfsbeheerder voor toegang."

---

## Bestanden te wijzigen

| Bestand | Wijzigingen |
|---------|-------------|
| `src/components/manager/ManagerLoginScreen.tsx` | Tabs, registratieformulier met wachtwoord, form validatie |
| `src/components/driver/DriverLoginScreen.tsx` | Info banner toevoegen |
| `supabase/functions/create-manager-user/index.ts` | Password parameter ondersteuning |
| `src/i18n/locales/nl.json` | Nieuwe auth keys |
| `src/i18n/locales/en.json` | Nieuwe auth keys |
| `src/i18n/locales/fr.json` | Nieuwe auth keys |

---

## Registratie Flow (Manager)

```text
Gebruiker komt op /manager
        ↓
  ┌─────────────┐
  │ Klikt op    │
  │"Registreren"│
  └─────────────┘
        ↓
Vult formulier in + wachtwoord
        ↓
  ┌─────────────────────────┐
  │ Frontend valideert:     │
  │ - Alle verplichte velden│
  │ - Password requirements │
  │ - Akkoord voorwaarden   │
  └─────────────────────────┘
        ↓
  ┌─────────────────────────┐
  │ Edge Function:          │
  │ create-manager-user     │
  │                         │
  │ 1. Create company       │
  │ 2. Create auth user     │
  │    MET wachtwoord       │
  │ 3. Create user_role     │
  └─────────────────────────┘
        ↓
  ┌─────────────────────────┐
  │ Succes:                 │
  │ - Redirect naar login   │
  │ - "Inloggen" tab actief │
  │ - Toast: "Account       │
  │   aangemaakt!"          │
  └─────────────────────────┘
```

---

## Password Requirements

Het wachtwoordveld in het registratieformulier toont real-time validatie:
- ✅/❌ Minimaal 8 tekens
- ✅/❌ Minimaal 1 hoofdletter
- ✅/❌ Minimaal 1 kleine letter
- ✅/❌ Minimaal 1 cijfer

Dit hergebruikt de bestaande `PasswordRequirements` component uit `src/components/ui/password-requirements.tsx`.

---

## Voordelen

1. **Snellere onboarding** - Managers kunnen direct registreren met wachtwoord
2. **Minder verwarring** - Geen password reset email nodig bij eerste login
3. **Duidelijkheid voor chauffeurs** - Ze weten dat ze bij hun manager moeten zijn
4. **Consistente ervaring** - Beide login pagina's geven gepaste begeleiding
