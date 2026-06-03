## Probleem

DMI Trans (en elk bedrijf met actieve productie-koppeling) krijgt onterecht de rode banner *"Uw API-koppeling is nog niet volledig ingesteld. Test-credentials ontbreken."*

**Oorzaak:** de RPC `get_onboarding_status` zet `has_chiron_test=true` alleen als er nog een rij `is_active=true` met `environment='test'` bestaat. Bij het opslaan van productie-credentials deactiveert de edge function `encrypt-credentials` echter alle bestaande actieve Chiron-rijen, waardoor de test-rij op `is_active=false` belandt. Een geslaagde testfase wordt zo niet meer herkend.

## Oplossing

Eén DB-migratie: pas `public.get_onboarding_status` aan zodat een actieve productie-credential óók telt als bewijs dat de testfase voltooid is.

```sql
SELECT EXISTS(
  SELECT 1 FROM company_api_credentials
  WHERE company_id = p_company_id
    AND provider = 'chiron'
    AND is_active = true
    AND environment IN ('test','production')
) INTO v_has_chiron_test;
```

De rest van de functie blijft ongewijzigd. `has_chiron_production` blijft strict op `environment='production'`.

## Effect

- Bedrijven in productie (zoals DMI Trans): banner verdwijnt.
- Bedrijven nog in testfase: ongewijzigd.
- Bedrijven zonder credentials: banner blijft terecht zichtbaar.

Geen frontend- of edge-function wijzigingen nodig.
