
# Plan: Jaarlijkse Korting Wijzigen van 17% naar 10%

## Overzicht

De jaarlijkse prijzen moeten 10% goedkoper zijn dan de maandelijkse prijzen, zowel in de copywriting op de website als in Stripe. Momenteel staat alles op 17%.

---

## Prijsberekening (10% korting)

| Tier | Maandelijks | Jaarlijks per maand | Jaarlijks totaal |
|------|-------------|---------------------|------------------|
| Starter | €69,95 | €62,955 | €755,46/jaar |
| Team | €59,95 | €53,955 | €647,46/jaar |
| Professional | €49,95 | €44,955 | €539,46/jaar |
| Enterprise | €39,95 | €35,955 | €431,46/jaar |

---

## Onderdeel 1: Copywriting Aanpassingen

### Bestanden die worden aangepast

| Bestand | Wijziging |
|---------|-----------|
| `src/components/onboarding/PricingSection.tsx` | `yearlyDiscount = 0.17` → `yearlyDiscount = 0.10` |
| `src/components/manager/tabs/SubscriptionTab.tsx` | `YEARLY_DISCOUNT = 0.17` → `YEARLY_DISCOUNT = 0.10` en Badge `-17%` → `-10%` |

### i18n Locale Bestanden (NL, EN, FR)

| Bestand | Key | Oude waarde | Nieuwe waarde |
|---------|-----|-------------|---------------|
| `src/i18n/locales/nl.json` | `pricing.savePercent` | "Bespaar 17%" | "Bespaar 10%" |
| `src/i18n/locales/nl.json` | `manager.payment.yearlyDiscount` | "Jaarlijkse korting (17%)" | "Jaarlijkse korting (10%)" |
| `src/i18n/locales/nl.json` | `manager.subscription.yearlyDiscountSaving` | "17% jaarkorting besparing" | "10% jaarkorting besparing" |
| `src/i18n/locales/en.json` | `pricing.savePercent` | "Save 17%" | "Save 10%" |
| `src/i18n/locales/en.json` | `manager.payment.yearlyDiscount` | "Yearly discount (17%)" | "Yearly discount (10%)" |
| `src/i18n/locales/en.json` | `manager.subscription.yearlyDiscountSaving` | "17% annual discount saving" | "10% annual discount saving" |
| `src/i18n/locales/fr.json` | `pricing.savePercent` | "Économisez 17%" | "Économisez 10%" |
| `src/i18n/locales/fr.json` | `manager.payment.yearlyDiscount` | "Réduction annuelle (17%)" | "Réduction annuelle (10%)" |
| `src/i18n/locales/fr.json` | `manager.subscription.yearlyDiscountSaving` | "Économie de 17% annuelle" | "Économie de 10% annuelle" |

---

## Onderdeel 2: Stripe Prijzen Aanpassen

De huidige Stripe prijzen zijn incorrect geconfigureerd. De jaarlijkse `price_id`'s verwijzen naar producten met verkeerde prijzen.

### Optie A: Nieuwe Live Producten via Stripe API (Aanbevolen)

Zodra je de **live Stripe secret key** hebt geconfigureerd, maak ik 4 nieuwe jaarlijkse producten aan met de correcte prijzen:

| Product | Jaarlijkse prijs per voertuig | Berekening |
|---------|------------------------------|------------|
| APEX Starter Yearly | €755,46/jaar | €69,95 × 12 × 0.90 |
| APEX Team Yearly | €647,46/jaar | €59,95 × 12 × 0.90 |
| APEX Professional Yearly | €539,46/jaar | €49,95 × 12 × 0.90 |
| APEX Enterprise Yearly | €431,46/jaar | €39,95 × 12 × 0.90 |

### Edge Function Update

Na het aanmaken van de live producten update ik `supabase/functions/create-checkout/index.ts`:

```text
Regels 52-86: PRICING_TIERS_YEARLY
- Nieuwe price_id's invoegen
- Commentaar updaten naar "10% discount"
- price_per_vehicle waarden bijwerken
```

---

## Onderdeel 3: Jouw Actie Vereist

### Stap 1: Live Stripe Key
1. Ga naar https://dashboard.stripe.com
2. Zorg dat je **NIET** in test-modus bent
3. Ga naar **Developers → API keys**
4. Kopieer de **Secret key** (begint met `sk_live_...`)
5. Geef deze aan mij om de `STRIPE_SECRET_KEY` secret te updaten

### Stap 2: Webhook (optioneel maar aanbevolen)
1. In Stripe Dashboard → Developers → Webhooks
2. Endpoint: `https://sbehsnndszeamowstrya.supabase.co/functions/v1/stripe-webhook`
3. Events selecteren: `customer.subscription.*`, `invoice.*`
4. Kopieer de webhook signing secret

---

## Samenvatting Wijzigingen

| Categorie | Bestanden | Actie |
|-----------|-----------|-------|
| **Frontend Logica** | 2 componenten | 17% → 10% constante |
| **i18n Teksten** | 3 locale bestanden | 9 vertalingen bijwerken |
| **Stripe Producten** | Via API | 4 nieuwe jaarlijkse prijzen |
| **Edge Function** | 1 bestand | Nieuwe price_id's |
| **Secrets** | 1-2 secrets | Live keys configureren |

---

## Verificatie Na Implementatie

- [ ] Website toont "Bespaar 10%" bij jaarlijkse toggle
- [ ] Prijscalculator berekent correct met 10% korting
- [ ] Manager dashboard toont "-10%" badge
- [ ] Stripe checkout heeft correcte jaarlijkse prijzen
- [ ] Geen "Sandbox" badge meer zichtbaar in checkout
