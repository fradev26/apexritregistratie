

# Plan: Database Cleanup - Alle Bedrijven Verwijderen Behalve Demo Account

## Overzicht

We gaan alle bedrijven en hun gerelateerde gegevens verwijderen behalve het **Demo Taxi BV** account (`4925e17e-2642-41b0-9a0f-687a753c922e`).

## Te Verwijderen Bedrijven

| Bedrijf | ID | Data |
|---------|-----|------|
| Frades BV (intern) | `5460c36c-0121-4310-b6e1-04fe71574fac` | 2 chauffeurs, 1 voertuig, 4 API credentials, 1 document, 20 test rides |
| Taxi Gerda | `e9ad8b7f-5c37-4d1b-b13c-210c10308f73` | 1 chauffeur, 1 voertuig |
| Frades BV (dup) | `0aa6355b-a215-4e62-9554-1b76d60f71b4` | 1 chauffeur, 1 voertuig |

## Te Behouden

- **Demo Taxi BV** met 30 chauffeurs, 18 voertuigen, 19.552 ritten
- **Platform admin account** (`admin@apex.taxi`)

## Implementatie

### Stap 1: Verwijder gerelateerde data (in correcte volgorde)

De verwijdering moet in deze volgorde gebeuren vanwege foreign key relaties:

1. **Ritten** (`rides`) - verwijder alle ritten van de te verwijderen bedrijven
2. **Toewijzingen** (`assignments`) - verwijder alle toewijzingen
3. **Chiron test rides** (`chiron_test_rides`) - verwijder test data
4. **Chat berichten** (`chat_messages`) - verwijder chat historie
5. **Driver documenten** (`driver_documents`) - verwijder chauffeur documenten
6. **Vehicle documenten** (`vehicle_documents`) - verwijder voertuig documenten
7. **Company documenten** (`company_documents`) - verwijder bedrijfsdocumenten
8. **API credentials** (`company_api_credentials`) - verwijder API koppelingen
9. **Chauffeurs** (`drivers`) - verwijder chauffeurs
10. **Voertuigen** (`vehicles`) - verwijder voertuigen
11. **User roles** (`user_roles`) - verwijder gebruikersrollen (behalve platform_admin)
12. **Bedrijven** (`companies`) - verwijder bedrijven

### Stap 2: Auth users opruimen

De auth users voor de verwijderde managers en chauffeurs moeten ook opgeruimd worden via een edge function (auth.admin API).

## SQL Migratie

```sql
-- Demo company ID to KEEP
-- 4925e17e-2642-41b0-9a0f-687a753c922e

-- Step 1: Delete rides for companies to be removed
DELETE FROM rides 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 2: Delete assignments for drivers from companies to be removed
DELETE FROM assignments 
WHERE driver_id IN (
  SELECT id FROM drivers 
  WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e'
);

-- Step 3: Delete chiron test rides
DELETE FROM chiron_test_rides 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 4: Delete chat messages
DELETE FROM chat_messages 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 5: Delete driver documents
DELETE FROM driver_documents 
WHERE driver_id IN (
  SELECT id FROM drivers 
  WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e'
);

-- Step 6: Delete vehicle documents
DELETE FROM vehicle_documents 
WHERE vehicle_id IN (
  SELECT id FROM vehicles 
  WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e'
);

-- Step 7: Delete company documents
DELETE FROM company_documents 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 8: Delete API credentials
DELETE FROM company_api_credentials 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 9: Delete drivers
DELETE FROM drivers 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 10: Delete vehicles
DELETE FROM vehicles 
WHERE company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 11: Delete user roles (keep platform_admin and demo company manager)
DELETE FROM user_roles 
WHERE company_id IS NOT NULL 
  AND company_id != '4925e17e-2642-41b0-9a0f-687a753c922e';

-- Step 12: Delete companies
DELETE FROM companies 
WHERE id != '4925e17e-2642-41b0-9a0f-687a753c922e';
```

## Resultaat Na Cleanup

| Tabel | Overblijvende Records |
|-------|----------------------|
| companies | 1 (Demo Taxi BV) |
| drivers | 30 |
| vehicles | 18 |
| rides | 19.552 |
| assignments | 30 |
| user_roles | 2 (platform_admin + demo manager) |
| Overige tabellen | 0 |

## Opmerking

De auth.users voor de verwijderde accounts blijven bestaan maar zijn niet meer gekoppeld aan bedrijfsdata. Deze kunnen later handmatig worden opgeruimd indien gewenst, maar ze hebben geen toegang meer tot het systeem.

