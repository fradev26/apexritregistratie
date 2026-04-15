

## Plan: API-stap onboarding pas voltooien bij test + productie credentials

### Probleem
De onboarding API-stap wordt momenteel als voltooid gemarkeerd zodra er één actieve Chiron credential bestaat (`has_chiron_active`). De vereiste is dat ZOWEL test- als productie-credentials moeten bestaan voordat de stap als voltooid geldt. De testfase zelf (20 berichten) is geen vereiste.

### Wijzigingen

**1. Database-migratie: `get_onboarding_status` functie aanpassen**

Huidige logica:
```sql
SELECT EXISTS(
  SELECT 1 FROM company_api_credentials 
  WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true
) INTO v_has_chiron_active;
```

Nieuwe logica — controleert of er zowel een test- als een productie-credential actief is:
```sql
SELECT EXISTS(
  SELECT 1 FROM company_api_credentials 
  WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true AND environment = 'test'
) INTO v_has_chiron_test;

SELECT EXISTS(
  SELECT 1 FROM company_api_credentials 
  WHERE company_id = p_company_id AND provider = 'chiron' AND is_active = true AND environment = 'production'
) INTO v_has_chiron_production;
```

Retourneer twee nieuwe velden (`has_chiron_test`, `has_chiron_production`) in plaats van `has_chiron_active`.

**2. `useOnboardingProgress.ts` aanpassen**

- Update `OnboardingStatusResult` interface: vervang `has_chiron_active` door `has_chiron_test` en `has_chiron_production`
- Step 4 logica wordt: `step4Complete = status.has_chiron_test && status.has_chiron_production`

**3. Geen andere wijzigingen nodig**

De `DriverApp.tsx` logica en RLS policies blijven ongewijzigd — die kijken naar de credential-records zelf, niet naar de onboarding status.

