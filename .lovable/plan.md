

## Probleem: Chauffeurs zien "geen API-koppeling" ondanks actieve credentials

### Oorzaak

De RLS-policy op `company_api_credentials` voor chauffeurs is:

```sql
has_role(auth.uid(), 'driver'::app_role) 
AND (company_id = get_driver_company_id(auth.uid()))
```

De functie `has_role()` zoekt **alleen in de `user_roles` tabel**. Maar chauffeurs krijgen hun rol via de `drivers` tabel (het systeem gebruikt `get_current_user_auth_info` dat een driver-rol afleidt als de gebruiker in `drivers` bestaat). Chauffeurs hebben dus **geen rij in `user_roles`**, waardoor `has_role(auth.uid(), 'driver')` altijd `false` retourneert.

Resultaat: de query in `DriverApp.tsx` (regel 90-98) retourneert silently geen rijen vanwege RLS, en `hasApiConnection` wordt `false`.

### Oplossing

Pas de RLS SELECT-policy op `company_api_credentials` aan zodat deze ook werkt voor chauffeurs die alleen in de `drivers` tabel staan:

**Huidige policy** (werkt niet):
```sql
has_role(auth.uid(), 'driver'::app_role) 
AND (company_id = get_driver_company_id(auth.uid()))
```

**Nieuwe policy**:
```sql
(company_id = get_driver_company_id(auth.uid()))
AND get_driver_company_id(auth.uid()) IS NOT NULL
```

Dit controleert direct of de gebruiker een chauffeur is (via `get_driver_company_id`) zonder afhankelijk te zijn van `user_roles`. De `IS NOT NULL` check voorkomt dat niet-chauffeurs toegang krijgen.

### Implementatie

1. **Database-migratie**: Drop de bestaande "Drivers can check if their company has API credentials" policy en vervang door de gecorrigeerde versie.

Dat is alles — geen codewijzigingen nodig. Het probleem zit puur in de RLS-policy.

