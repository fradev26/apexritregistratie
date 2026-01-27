
# Plan: Bedrijfsgegevens Bijwerken

## Samenvatting

Update van de bedrijfsgegevens naar de correcte informatie van Frades BV op alle plekken waar deze worden weergegeven.

---

## Nieuwe Bedrijfsgegevens

| Veld | Nieuwe Waarde |
|------|---------------|
| Bedrijfsnaam | Frades BV |
| Locatie | Gent, België |
| BTW-nummer | BE1022876282 |
| KBO-nummer | 1022.876.282 (afgeleid van BTW) |
| Telefoonnummer | +32 495 81 60 06 (zelfde als WhatsApp) |

---

## Bestanden die worden aangepast

### 1. `src/components/onboarding/CompanyInfoSection.tsx`

**Wijzigingen:**
- Bedrijfsnaam: "APEX Tracker BV" naar "Frades BV" (via i18n)
- Adres: "Brussel, België" naar "Gent, België" (via i18n)
- KBO: "1012.345.678" naar "1022.876.282"
- BTW: "BE1012.345.678" naar "BE1022876282"
- Telefoonnummer: "+32 471 23 45 67" naar "+32 495 81 60 06"

### 2. `src/components/onboarding/Footer.tsx`

**Wijzigingen:**
- Bedrijfsnaam: "APEX Tracker BV" naar "Frades BV"
- Locatie: "Brussel, België" naar "Gent, België"
- KBO/BTW: Bijwerken naar correcte nummers

### 3. `src/i18n/locales/nl.json`, `en.json`, `fr.json`

**Wijzigingen in `companyInfo` sectie:**
- `name`: "APEX Tracker BV" naar "Frades BV"
- `address`: Lokatie aanpassen naar "Gent, België" / "Ghent, Belgium" / "Gand, Belgique"

---

## Technische Details

De wijzigingen zijn puur tekstuele updates:
- Hardcoded waarden in componenten worden bijgewerkt
- i18n vertalingen worden aangepast voor meertalige consistentie
- Telefoonlinks worden geupdate naar het correcte formaat

---

## Overzicht Wijzigingen

| Bestand | Wijziging |
|---------|-----------|
| `src/components/onboarding/CompanyInfoSection.tsx` | KBO, BTW, telefoon hardcoded |
| `src/components/onboarding/Footer.tsx` | Bedrijfsnaam, locatie, KBO/BTW |
| `src/i18n/locales/nl.json` | companyInfo.name, companyInfo.address |
| `src/i18n/locales/en.json` | companyInfo.name, companyInfo.address |
| `src/i18n/locales/fr.json` | companyInfo.name, companyInfo.address |

---

## Resultaat

Na implementatie worden de correcte bedrijfsgegevens van Frades BV consistent weergegeven op:
- De CompanyInfo sectie (na de hero)
- De Footer (onderaan elke pagina)
- In alle drie de talen (NL, EN, FR)
