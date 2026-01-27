

# Verwijder Alle Demo Referenties

## Overzicht

De gebruiker wil alle verwijzingen naar "demo" verwijderen van de landingspagina, inclusief de mobiele sticky CTA-balk onderaan.

## Te Wijzigen Onderdelen

### 1. MobileStickyCTA Component Verwijderen

De mobiele sticky CTA-balk onderaan het scherm (zichtbaar in de screenshot met "demoRequest.submit") wordt volledig verwijderd.

| Actie | Bestand |
|-------|---------|
| Verwijder component | `src/components/onboarding/MobileStickyCTA.tsx` |
| Verwijder import & gebruik | `src/pages/OnboardingPage.tsx` |

### 2. Footer CTA Tekst Aanpassen

De footer bevat "Vraag een demo aan" als CTA tekst.

| Huidige tekst | Nieuwe tekst |
|---------------|--------------|
| "Vraag een demo aan" | "Start uw proefperiode" |

### 3. Contact Onderwerp Aanpassen

In het contactformulier staat "Demo aanvragen" als onderwerp optie.

| Huidige tekst | Nieuwe tekst |
|---------------|--------------|
| "Demo aanvragen" | "Proefperiode starten" |

## Technische Wijzigingen

### Bestand 1: `src/pages/OnboardingPage.tsx`
- Verwijder import van `MobileStickyCTA`
- Verwijder de `<MobileStickyCTA>` component uit de JSX

### Bestand 2: `src/components/onboarding/MobileStickyCTA.tsx`
- Verwijder het complete bestand (niet meer nodig)

### Bestand 3: `src/i18n/locales/nl.json`
- Wijzig `footer.registerNow`: "Vraag een demo aan" → "Start uw proefperiode"
- Wijzig `contact.subjects.demo`: "Demo aanvragen" → "Proefperiode starten"

### Bestand 4: `src/i18n/locales/en.json`
- Wijzig `footer.registerNow` equivalent
- Wijzig `contact.subjects.demo` equivalent

### Bestand 5: `src/i18n/locales/fr.json`
- Wijzig `footer.registerNow` equivalent
- Wijzig `contact.subjects.demo` equivalent

## Visueel Resultaat

**Voor:**
```
┌────────────────────────────────┐
│  [Pagina content]              │
├────────────────────────────────┤
│  [demoRequest.submit →]  [WA]  │  ← Sticky balk
└────────────────────────────────┘
```

**Na:**
```
┌────────────────────────────────┐
│  [Pagina content]              │
│                          [WA]  │  ← Alleen WhatsApp knop
└────────────────────────────────┘
```

## Opmerking

De sticky CTA was bedoeld om mobiele gebruikers naar het registratieformulier te leiden, maar aangezien de strategie nu focust op een directe free trial flow (zie memory), is deze extra CTA niet meer nodig. De primaire CTA in de hero sectie en de WhatsApp button blijven beschikbaar voor conversie.

