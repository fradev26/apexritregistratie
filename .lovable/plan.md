
# Plan: Fix Driver API Connection Check & Finaliseer Driver Component

## Probleem Geïdentificeerd

De oorzaak van de "API-koppeling Niet Ingesteld" foutmelding is een **RLS (Row Level Security) policy probleem**:

### Database Status
- Frades BV heeft **actieve production credentials** met `test_phase_completed_at` correct ingevuld
- De query zou moeten werken

### RLS Policy Probleem
De huidige SELECT policy op `company_api_credentials`:
```sql
has_role(auth.uid(), 'company_manager') AND company_id = get_user_company_id(auth.uid())
OR has_role(auth.uid(), 'platform_admin')
```

**Drivers hebben geen leesrechten op deze tabel!** Daarom retourneert de query `null` en wordt `hasApiConnection` op `false` gezet.

---

## Oplossing

### Stap 1: Voeg RLS Policy toe voor Drivers

Drivers moeten minimale leesrechten krijgen om te controleren of hun bedrijf API credentials heeft:

```sql
-- Drivers kunnen alleen controleren OF credentials bestaan (niet de secrets zien)
CREATE POLICY "Drivers can check if their company has API credentials"
ON public.company_api_credentials
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'driver'::app_role) 
  AND company_id = get_user_company_id(auth.uid())
);
```

**Veiligheid**: Deze policy is veilig omdat:
- Drivers kunnen alleen records van hun EIGEN bedrijf zien
- De `client_secret` is versleuteld opgeslagen (AES-256-GCM)
- De query in DriverApp selecteert alleen `id, is_active, environment, test_phase_completed_at` - geen secrets

### Stap 2: Optimaliseer de Query in DriverApp.tsx

De huidige query is correct, maar kan robuuster:

```typescript
// Huidige query (correct, maar kleine optimalisatie mogelijk)
const { data: apiCredentials } = await supabase
  .from('company_api_credentials')
  .select('id, is_active, environment, test_phase_completed_at')
  .eq('company_id', companyId)
  .eq('provider', 'chiron')
  .eq('is_active', true)
  .order('created_at', { ascending: false })
  .limit(1)
  .maybeSingle();
```

**Verbetering**: Voeg logging toe voor debugging en behandel de edge case waar `companyId` niet beschikbaar is.

### Stap 3: Cleanup Duplicate Active Test Credentials

Er zijn nog steeds 2 actieve credentials (1 production, 1 test). De test credential zonder `test_phase_completed_at` kan opgeruimd worden:

```sql
UPDATE company_api_credentials
SET is_active = false
WHERE company_id = '29ba6e89-231a-40e3-85f1-ce69608b9156'
  AND environment = 'test'
  AND test_phase_completed_at IS NULL;
```

---

## Bestanden te Wijzigen

| Bestand | Actie | Beschrijving |
|---------|-------|--------------|
| SQL Migratie | **Nieuw** | RLS policy voor drivers om API credentials te kunnen checken |
| SQL Migratie | **Nieuw** | Cleanup duplicate test credentials |
| `src/pages/DriverApp.tsx` | **Wijzigen** | Voeg betere logging toe voor debugging |

---

## Technische Details

### Waarom Dit Werkt

```text
VOOR (huidige situatie):
1. Driver logt in → role = 'driver', company_id = '29ba...'
2. Query naar company_api_credentials
3. RLS blokkeert (driver mag niet lezen) → data = null
4. hasApiConnection = false → NoApiConnectionScreen

NA (na fix):
1. Driver logt in → role = 'driver', company_id = '29ba...'
2. Query naar company_api_credentials
3. RLS staat toe (nieuwe policy) → data = {environment: 'production', ...}
4. hasApiConnection = true → DriverDashboard
```

### Veiligheidsoverwegingen

De nieuwe RLS policy is veilig omdat:
1. **Scope beperkt**: Drivers kunnen alleen records van hun eigen bedrijf zien
2. **Kolommen beperkt**: De query selecteert GEEN sensitive data (client_secret)
3. **Encryptie intact**: Zelfs als ze de hele rij zouden selecteren, is client_secret versleuteld

---

## Samenvatting Driver Component Status

Na deze fix zal de Driver App volledig functioneel zijn met:

| Feature | Status | Notities |
|---------|--------|----------|
| Login/Logout | ✅ Werkt | Via Supabase Auth |
| API Connection Check | 🔧 Fix nodig | RLS policy ontbreekt |
| Vehicle Assignment Check | ✅ Werkt | |
| GPS Tracking | ✅ Werkt | |
| Trip Start/Stop | ✅ Werkt | |
| Automatische Prijsberekening | ✅ Nieuw | FRADES pricing sheet |
| Handmatige Prijs Override | ✅ Nieuw | Voor Uber ritten etc. |
| Offline Support | ✅ Werkt | IndexedDB opslag |
| Meertalig (NL/EN/FR) | ✅ Werkt | |
| PWA Support | ✅ Werkt | Service worker |

---

## Implementatie Stappen

1. **Database migratie uitvoeren**: Nieuwe RLS policy voor drivers
2. **Database cleanup**: Deactiveer oude test credentials
3. **Code verbetering**: Logging toevoegen voor debugging
4. **Testen**: Opnieuw inloggen als driver en verifiëren dat het dashboard verschijnt
