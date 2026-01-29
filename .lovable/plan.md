
# Plan: Digitale vs. Fysieke Chiron Link Pagina

## Overzicht
Nieuwe SEO-geoptimaliseerde landingspagina die uitlegt waarom een digitale/software-gebaseerde Chiron-koppeling (zoals APEX Tracker) voordeliger is dan een fysiek ingebouwd toestel (taximeter met ingebouwde Chiron-module).

## URL-structuur
- **Route**: `/chiron-digitaal-vs-fysiek`
- Past in de bestaande Chiron-silo: `/chiron-*`

## Pagina Inhoud

### 1. Hero Sectie
- Badge: "Digitaal vs. Fysiek"
- Titel: "Digitale Chiron Koppeling vs. Fysiek Toestel"
- Subtitle: "Waarom steeds meer taxibedrijven kiezen voor software in plaats van hardware"

### 2. Kern Vergelijkingstabel
| Aspect | Fysiek Toestel | Digitale Oplossing |
|--------|---------------|-------------------|
| Aanschafkosten | €800-1500+ per voertuig | Vanaf €39,95/maand |
| Installatie | Garage bezoek, downtime | 5 minuten setup |
| Updates | Terugroepacties, werkplaats | Automatisch, real-time |
| Flexibiliteit | Vast in voertuig | Werkt op elke smartphone |
| Bij vervanging voertuig | Nieuwe aankoop of demontage | Account overzetten |
| Storingen | Hardware naar reparatie | Softwarefixes binnen uren |
| Offline werken | Beperkt | Volledige offline modus |

### 3. Nadelen Fysiek Toestel Sectie
- Hoge initiële investering (€800-1500)
- Installatiekosten en downtime
- Apparaat veroudert (geen software updates)
- Bij defect: geen ritregistratie mogelijk
- Gekoppeld aan specifiek voertuig
- Aparte hardware voor backup nodig

### 4. Voordelen Digitale Oplossing Sectie
- Geen kapitaalsinvestering
- Werkt op bestaande smartphones
- Automatische updates en verbeteringen
- Eenvoudig schaalbaar (voertuigen toevoegen/verwijderen)
- Niet afhankelijk van specifieke hardware
- Manager dashboard inbegrepen

### 5. Wanneer Fysiek Overwegen Sectie
Eerlijke nuance: Fysieke toestellen kunnen zinvol zijn bij:
- Zeer oude voertuigen zonder smartphone-houder
- Chauffeurs die geen smartphone willen gebruiken
- Gecombineerde taximeter + Chiron oplossingen (al-in-één)

### 6. Kostenberekening Sectie
Interactieve vergelijking: "Bereken uw TCO (Total Cost of Ownership) over 3 jaar"
- Fysiek: €1200 + €0/maand = €1200 (excl. onderhoud, installatie, vervanging)
- Digitaal: €0 + €49,95×36 = €1798 (incl. updates, support, dashboard)

Met 2+ voertuigen: digitaal vaak voordeliger binnen 18 maanden.

### 7. CTA Sectie
- "Start gratis met digitale Chiron-koppeling"
- Link naar contactpagina voor vragen

## Technische Implementatie

### Benodigde Bestanden

1. **`src/pages/ChironDigitaalVsFysiekPage.tsx`**
   - Nieuwe pagina component
   - Volgt patroon van ChironTaxiSoftwarePage
   - Inclusief Navbar, Footer, PageSEO

2. **`src/components/SubdomainRouter.tsx`**
   - Nieuwe route toevoegen: `/chiron-digitaal-vs-fysiek`

3. **`public/sitemap.xml`**
   - Nieuwe URL entry met priority 0.8

4. **`src/i18n/locales/nl.json`**
   - Nieuwe `chironDigitalVsFysical` vertaalsleutels

5. **`src/i18n/locales/en.json`**
   - Engelse vertalingen

6. **`src/i18n/locales/fr.json`**
   - Franse vertalingen

### SEO Optimalisatie

**Meta Tags**:
- Title: "Digitale vs. Fysieke Chiron Koppeling | Taxi Software Vergelijking"
- Description: "Vergelijk digitale Chiron software met fysieke inbouwtoestellen. Ontdek de voor- en nadelen voor uw taxibedrijf. Objectief advies van APEX Tracker."
- Keywords: "chiron digitaal fysiek vergelijken, chiron toestel vs app, taxi chiron software hardware, chiron taximeter alternatief"

**Structured Data**:
- BreadcrumbSchema: Home > Chiron Digitaal vs. Fysiek
- FAQPageSchema: 5-6 veelgestelde vragen over de keuze
- ComparisonSchema (indien beschikbaar) of ArticleSchema

### Interne Linking
- Link vanuit: `/chiron-koppeling`, `/chiron-taxi-software`
- Link naar: Homepage, Contact, Pricing
- Footer: toevoegen aan Chiron-gerelateerde links

## Geschatte Wijzigingen

| Bestand | Actie |
|---------|-------|
| `src/pages/ChironDigitaalVsFysiekPage.tsx` | Nieuw (300-400 regels) |
| `src/components/SubdomainRouter.tsx` | 1 regel route toevoegen |
| `public/sitemap.xml` | 1 URL entry toevoegen |
| `src/i18n/locales/nl.json` | ~80-100 vertaalsleutels |
| `src/i18n/locales/en.json` | ~80-100 vertaalsleutels |
| `src/i18n/locales/fr.json` | ~80-100 vertaalsleutels |
