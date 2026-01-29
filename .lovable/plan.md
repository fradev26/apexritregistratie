
# Plan: Stripe Productie Prijzen Aanmaken en Configureren

## Samenvatting van het Probleem
De checkout faalt met de foutmelding `No such price: 'price_1SuBwKJr9hwWIyJDECcFp1u0'`. Dit komt omdat:
1. De Stripe secret key is bijgewerkt naar productie
2. De price IDs in de code verwijzen naar **test mode** prijzen
3. In de Stripe productie-omgeving bestaan geen APEX Tracker producten/prijzen

## Oplossing
Nieuwe Stripe producten en prijzen aanmaken in productie, en de edge function updaten met de nieuwe price IDs.

## Stappen

### Stap 1: Maandelijkse Stripe Producten/Prijzen Aanmaken
Vier recurring subscription producten aanmaken voor maandelijkse betalingen:

| Plan | Prijs per Voertuig/Maand | Interval |
|------|--------------------------|----------|
| Starter | €69.95 | month |
| Team | €59.95 | month |
| Professional | €49.95 | month |
| Enterprise | €39.95 | month |

### Stap 2: Jaarlijkse Stripe Producten/Prijzen Aanmaken (10% korting)
Vier recurring subscription producten aanmaken voor jaarlijkse betalingen:

| Plan | Prijs per Voertuig/Jaar | Interval |
|------|-------------------------|----------|
| Starter Yearly | €755.46 (€62.96/maand equivalent) | year |
| Team Yearly | €647.46 (€53.96/maand equivalent) | year |
| Professional Yearly | €539.46 (€44.96/maand equivalent) | year |
| Enterprise Yearly | €431.46 (€35.96/maand equivalent) | year |

### Stap 3: Edge Function Updaten
De `supabase/functions/create-checkout/index.ts` bijwerken met de nieuwe productie price IDs en product IDs.

## Technische Details

De `create-checkout` edge function bevat hardcoded price IDs in twee objecten:
- `PRICING_TIERS_MONTHLY` (regels 17-50)
- `PRICING_TIERS_YEARLY` (regels 53-86)

Deze moeten worden vervangen door de nieuwe productie price IDs zodra de producten zijn aangemaakt.

## Geschatte Impact
- **8 nieuwe Stripe producten** met recurring prijzen
- **1 edge function update** (`create-checkout/index.ts`)
- Geen database wijzigingen nodig
- Geen frontend wijzigingen nodig (de prijzen worden al correct berekend in de UI)
