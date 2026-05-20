## Doel
Contact us pagina (`src/pages/ContactPage.tsx`) volledig consistent maken met de rest van de site, en het telefoonnummer volledig verwijderen.

## Bron van waarheid
Elders op de site (CompanyInfoSection, i18n `companyInfo.*`, brand memory):
- **Email:** `info@apextracker.be`
- **Bedrijf/adres:** Frades BV — Gent, België
- Telefoon: blijft enkel bestaan in driver/support flows (WhatsApp, blog CTA, CompanyInfoSection) — buiten scope.

ContactPage gebruikt nu afwijkend `taxi@frades.be` + telefoonnummer `0468 35 06 40` → fout.

## Wijzigingen in `src/pages/ContactPage.tsx`

1. **Telefoon volledig verwijderen**
   - Verwijder de hele "Phone" `<Card>` (regels ~162–174) inclusief icon, label en uren-tekst.
   - Verwijder `telephone="+32 468 35 06 40"` uit `<ContactPageSchema>` props (en de prop uit het component als die nergens anders gebruikt wordt — anders gewoon weglaten bij de call).
   - Verwijder de "muted info box" onderaan de linkerkolom die `t('contact.info.phone')` als label hergebruikt voor responstijd (regels ~184–188). Responstijd verhuist naar de e-mailkaart als kleine subregel, of wordt vervangen door een neutrale tekst zonder telefoonverwijzing.

2. **Email consistent maken**
   - Vervang `taxi@frades.be` door `info@apextracker.be` in:
     - `<ContactPageSchema email=...>`
     - de email-kaart body.
   - Maak het e-mailadres klikbaar (`<a href="mailto:info@apextracker.be">`).

3. **Adres consistent maken**
   - Email-kaart, address-kaart en `<ContactPageSchema address=...>` afstemmen op `Frades BV, Gent, België` (gebruik bestaande i18n key `companyInfo.address` voor weergave; schema-velden hardcoded houden conform schema.org).
   - Verwijder het straat-/postcode-detail dat niet elders bestaat (`streetAddress: "België"`, `postalCode: "9000"`) — vervang `streetAddress` door leeg of laat schema beperkter zijn (`addressLocality: "Gent"`, `addressCountry: "BE"`).

4. **Layout / lege ruimte voorkomen**
   - Linker kolom heeft nu 3 cards + info box. Na verwijdering: 1 e-mailkaart + 1 adreskaart.
   - Voeg een derde kaart "Reactietijd" toe (Clock-icoon) met tekst uit `contact.responseTime` zodat de kolom gevuld blijft naast het rechter formulier (`lg:col-span-2`).
   - Verwijder de losse muted info box.

5. **Copy correctheid**
   - Controleer `contact.subtitle` / "We're happy to help"-achtige strings: behouden indien neutraal; geen verwijzing naar telefonische support.
   - i18n: `contact.info.phone`, `contact.info.hours` worden niet meer gebruikt op deze pagina — laten staan in locales (worden mogelijk elders gebruikt) of verwijderen indien ongebruikt. Check met `rg` en verwijder enkel als nergens anders gerefereerd.

## Acceptatie
- Geen telefoonnummer/`tel:` link/uren-tekst op `/contact`.
- E-mail = `info@apextracker.be`, adres = Gent, België — identiek aan CompanyInfoSection.
- Linker info-kolom vult de hoogte van het formulier zonder zichtbare gaten.
- Schema.org `ContactPage` bevat geen `telephone` veld meer.
- NL/EN/FR labels op de pagina blijven correct.

## Uit scope
- Telefoonnummer elders (CompanyInfoSection, WhatsApp button, blog CTA, driver screens) blijft ongewijzigd — dit is een ondersteuningskanaal, niet de publieke contactpagina.
