
# Plan: Dynamische Wachtwoordvereisten Weergave

## Overzicht
Dit plan implementeert real-time visuele feedback voor wachtwoordvereisten op alle pagina's waar wachtwoorden ingesteld kunnen worden. Gebruikers zien direct welke vereisten voldaan zijn (groen vinkje) en welke nog niet (rood kruisje), in plaats van alleen een statische tekst.

## Aanpak

### 1. Nieuwe Herbruikbare Component
**Bestand:** `src/components/ui/password-requirements.tsx`

Een nieuwe component die:
- Het huidige wachtwoord als prop ontvangt
- Real-time controleert tegen alle 4 vereisten
- Elke vereiste toont met een visuele indicator:
  - Groen vinkje (CheckCircle2) wanneer voldaan
  - Rood kruisje (XCircle) wanneer niet voldaan
- Volledig gelokaliseerd is (NL/EN/FR)

```text
Voorbeeld weergave:
  [X] Minimaal 8 tekens
  [✓] Minimaal één hoofdletter  
  [✓] Minimaal één kleine letter
  [X] Minimaal één cijfer
```

### 2. Aanpassingen ResetPasswordPage
**Bestand:** `src/pages/ResetPasswordPage.tsx`

Wijzigingen:
- Importeer de nieuwe `PasswordRequirements` component
- Vervang de statische `<p>` hint (regel 191-193) door de dynamische component
- Geef het huidige wachtwoord door als prop

### 3. Aanpassingen GenerateCredentialsDialog
**Bestand:** `src/components/manager/dialogs/GenerateCredentialsDialog.tsx`

Wijzigingen:
- Importeer de nieuwe `PasswordRequirements` component
- Voeg de component toe onder het wachtwoord invoerveld
- Dit helpt managers die handmatig een wachtwoord invoeren (de generator produceert altijd geldige wachtwoorden)

### 4. Nieuwe Vertalingen
**Bestanden:** `src/i18n/locales/nl.json`, `en.json`, `fr.json`

Toevoegen aan `auth.resetPasswordPage.requirements`:

| Key | NL | EN | FR |
|-----|----|----|-----|
| `minLength` | Minimaal 8 tekens | At least 8 characters | Au moins 8 caracteres |
| `uppercase` | Minimaal een hoofdletter | At least one uppercase letter | Au moins une majuscule |
| `lowercase` | Minimaal een kleine letter | At least one lowercase letter | Au moins une minuscule |
| `digit` | Minimaal een cijfer | At least one digit | Au moins un chiffre |

---

## Technische Details

### Component Props Interface
```typescript
interface PasswordRequirementsProps {
  password: string;
  className?: string;
}
```

### Validatie Logica
De component hergebruikt dezelfde regex patronen als de bestaande `validatePassword` functie:
- Lengte: `password.length >= 8`
- Hoofdletter: `/[A-Z]/.test(password)`
- Kleine letter: `/[a-z]/.test(password)`
- Cijfer: `/[0-9]/.test(password)`

### Visuele Stijl
- Voldaan: Groen tekst met `CheckCircle2` icoon
- Niet voldaan: Rode/gedempte tekst met `XCircle` icoon
- Compacte spacing voor mobiele weergave

---

## Bestanden die Worden Aangepast

| Bestand | Actie |
|---------|-------|
| `src/components/ui/password-requirements.tsx` | Nieuw |
| `src/pages/ResetPasswordPage.tsx` | Wijzigen |
| `src/components/manager/dialogs/GenerateCredentialsDialog.tsx` | Wijzigen |
| `src/i18n/locales/nl.json` | Wijzigen |
| `src/i18n/locales/en.json` | Wijzigen |
| `src/i18n/locales/fr.json` | Wijzigen |

---

## Voordelen
- Gebruikers zien direct welke vereisten nog niet voldaan zijn
- Minder frustratie bij het instellen van een nieuw wachtwoord
- Consistente ervaring op alle wachtwoord-gerelateerde pagina's
- Volledig gelokaliseerd in alle drie de talen
- Herbruikbare component voor toekomstige uitbreidingen
