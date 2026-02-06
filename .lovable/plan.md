# Plan: Manager Wachtwoordbeheer & @frades.be Speciale Flow

## Status: ✅ GEÏMPLEMENTEERD

Dit plan is volledig geïmplementeerd.

---

## Wat is er geïmplementeerd?

### 1. Manager Wachtwoord Wijzigen ✅

**Edge Function:** `update-driver-password`
- Managers kunnen wachtwoorden van hun chauffeurs wijzigen
- JWT verificatie + company_id check voor security
- Optionele email met nieuwe credentials naar chauffeur
- Activity logging in admin_activity_log

**UI Component:** `ChangePasswordDialog.tsx`
- Dialog met wachtwoord generatie
- Real-time password requirements indicator
- Checkbox om credentials naar chauffeur te mailen
- Success state met copy functionaliteit

**PersonnelSection Update:**
- "Wachtwoord Wijzigen" knop voor chauffeurs met user_id
- Naast bestaande "Verstuur Email" knop

### 2. Speciale @frades.be Flow ✅

**Edge Function:** `reset-frades-password`
- Detecteert @frades.be emails automatisch
- Genereert nieuw secure wachtwoord
- Stuurt credentials naar taxi@frades.be (niet naar chauffeur)
- Security: geeft altijd success terug (onthult niet of email bestaat)

**ForgotPasswordPage Update:**
- Detecteert @frades.be emails bij submit
- Toont speciale success message voor @frades.be
- Instruereert chauffeur om contact op te nemen met manager

### 3. i18n Updates ✅

Vertalingen toegevoegd in nl.json, en.json, fr.json:
- `manager.personnel.changePassword`
- `manager.personnel.passwordChanged`
- `manager.changePassword.*` (hele sectie)
- `auth.forgotPasswordPage.fradesSuccess.*`

### 4. Config Update ✅

Edge functions geregistreerd in supabase/config.toml:
- `update-driver-password`
- `reset-frades-password`

---

## Bestanden Aangemaakt/Gewijzigd

| Bestand | Status |
|---------|--------|
| `supabase/functions/update-driver-password/index.ts` | ✅ Nieuw |
| `supabase/functions/reset-frades-password/index.ts` | ✅ Nieuw |
| `src/components/manager/dialogs/ChangePasswordDialog.tsx` | ✅ Nieuw |
| `src/components/manager/tabs/PersonnelSection.tsx` | ✅ Bijgewerkt |
| `src/pages/ForgotPasswordPage.tsx` | ✅ Bijgewerkt |
| `src/i18n/locales/nl.json` | ✅ Bijgewerkt |
| `src/i18n/locales/en.json` | ✅ Bijgewerkt |
| `src/i18n/locales/fr.json` | ✅ Bijgewerkt |
| `supabase/config.toml` | ✅ Bijgewerkt |


