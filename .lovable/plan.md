
# Plan: Fix Pricing Plans Visibility voor Nieuwe Gebruikers

## Het Probleem
De checkout-knop is uitgeschakeld omdat `selectedPlan` undefined is. Dit komt doordat:

1. **Restrictieve RLS Policy**: De `pricing_plans` tabel heeft een RLS policy die alleen toestaat dat company managers het plan zien dat ze **al hebben geselecteerd**
2. **Kip-en-ei Probleem**: Nieuwe gebruikers hebben nog geen `selected_plan_id`, dus kunnen ze **geen enkel plan** zien om te selecteren
3. **Lege plans array**: De `fetchPlans()` functie retourneert een lege array, waardoor `getSelectedPlan()` undefined retourneert

## Database Status
De pricing plans staan correct in de database:
| Plan | Min Voertuigen | Max Voertuigen | Prijs |
|------|----------------|----------------|-------|
| Starter | 1 | 1 | €69.95 |
| Team | 2 | 5 | €59.95 |
| Professional | 6 | 10 | €49.95 |
| Enterprise | 11+ | - | €39.95 |

## De Oplossing
Voeg een nieuwe RLS policy toe waardoor **alle company managers** de actieve pricing plans kunnen bekijken (niet alleen hun geselecteerde plan).

## Technische Implementatie

### Database Migratie
Een nieuwe RLS policy toevoegen aan de `pricing_plans` tabel:

```sql
-- Allow all company managers to view active pricing plans
CREATE POLICY "Company managers can view active pricing plans"
  ON pricing_plans
  FOR SELECT
  USING (
    is_active = true 
    AND has_role(auth.uid(), 'company_manager'::app_role)
  );
```

### Waarom dit veilig is
- Pricing plans zijn **publieke informatie** (ze staan ook op de website)
- De policy limiteert alleen tot `is_active = true` plans
- Alleen geauthenticeerde company managers krijgen toegang
- Er zijn geen wijzigingen aan de bestaande code nodig - alleen de database policy

## Verwacht Resultaat
Na deze wijziging:
1. Nieuwe company managers zien alle 4 pricing tiers
2. De slider werkt en selecteert automatisch het juiste plan op basis van voertuigaantal
3. De checkout-knop wordt klikbaar zodra een plan geselecteerd is

## Bestanden te Wijzigen
- **Database**: Nieuwe RLS policy voor `pricing_plans` tabel

Er zijn geen frontend code wijzigingen nodig - de bestaande `fetchPlans()` en `getSelectedPlan()` logica werkt al correct.
