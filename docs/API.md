# APEX Tracker - API Documentatie

## Overzicht

Dit document beschrijft de API's en hooks die beschikbaar zijn voor ontwikkelaars.

## Authentication API

### AuthContext

De centrale authenticatie context voor de hele applicatie.

```typescript
import { useAuthContext } from '@/contexts/AuthContext';

const {
  user,        // User | null - Supabase user object
  session,     // Session | null - Current session
  role,        // 'platform_admin' | 'company_manager' | 'driver' | null
  companyId,   // string | null - Associated company ID
  driverId,    // string | null - Driver ID (for driver role)
  isLoading,   // boolean - Initial auth loading state
  signIn,      // (email, password) => Promise
  signUp,      // (email, password) => Promise
  signOut,     // () => Promise
} = useAuthContext();
```

### Cache Management

```typescript
import { clearAuthCache, invalidateAuthCache, isAuthCacheValid } from '@/contexts/AuthContext';

// Clear cache completely (forces new RPC call)
clearAuthCache();

// Increment version (invalidates on next access)
invalidateAuthCache();

// Check if current cache is valid
const isValid = isAuthCacheValid();
```

---

## Driver App Hooks

### useActiveTrip

Manages the current active trip state.

```typescript
import { useActiveTrip } from '@/hooks/useActiveTrip';

const {
  activeTrip,   // ActiveTrip | null
  startTrip,    // (ritnummer, startLocation) => void
  endTrip,      // (endLocation, distance, cost) => void
  isLoading,    // boolean
} = useActiveTrip();

// ActiveTrip interface
interface ActiveTrip {
  ritnummer: string;
  startTime: Date;
  startLocation: {
    latitude: number;
    longitude: number;
  };
}
```

### useGeolocation

Provides GPS position functionality.

```typescript
import { useGeolocation } from '@/hooks/useGeolocation';

const {
  getCurrentPosition,  // () => Promise<{latitude, longitude}>
  isLoading,          // boolean
  error,              // string | null
} = useGeolocation();

// Usage
try {
  const position = await getCurrentPosition();
  console.log(position.latitude, position.longitude);
} catch (error) {
  console.error('GPS unavailable:', error);
}
```

### useOnlineStatus

Tracks the device's online/offline status.

```typescript
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

const isOnline = useOnlineStatus(); // boolean

// Reacts to navigator.onLine changes
```

### useElapsedTime

Provides a live timer for trip duration.

```typescript
import { useElapsedTime } from '@/hooks/useElapsedTime';

const elapsedTime = useElapsedTime(startTime); // string "HH:MM:SS"

// Returns "00:00:00" if startTime is null
// Updates every second while active
```

---

## Manager Dashboard Hooks

### useManagerDashboardStats

Fetches dashboard statistics with realtime updates.

```typescript
import { useManagerDashboardStats } from '@/hooks/useManagerDashboardStats';

const {
  // Ride counts
  totalRides,
  ridesToday,
  ridesThisWeek,
  ridesThisMonth,
  activeRides,
  
  // Revenue
  revenueToday,
  revenueThisWeek,
  revenueThisMonth,
  revenueThisYear,
  revenuePreviousWeek,
  revenuePreviousMonth,
  
  // Chart data
  dailyRevenue,    // DailyRevenue[]
  monthlyRevenue,  // MonthlyRevenue[]
  
  // Leaderboard
  driverLeaderboard,  // DriverLeaderboardEntry[]
  
  // State
  isLoading,
  isRealtimeConnected,
  
  // Trends
  trends: { weekTrend, monthTrend },
  
  // Actions
  refreshStats,
} = useManagerDashboardStats(companyId);
```

### useChironTestPhase

Manages the Chiron test phase progress.

```typescript
import { useChironTestPhase } from '@/hooks/useChironTestPhase';

const {
  testRides,           // TestRide[]
  progress,            // { vertrek: number, aankomst: number, total: number }
  isComplete,          // boolean (total >= 20)
  isLoading,
  sendTestRide,        // (type: 'vertrek' | 'aankomst') => Promise
  refreshTestRides,
} = useChironTestPhase(companyId);
```

### useOnboardingProgress

Tracks the onboarding flow progress.

```typescript
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';

const {
  steps,           // OnboardingStep[]
  currentStep,     // number
  isComplete,      // boolean
  tourDismissed,   // boolean
  isLoading,
  refreshProgress,
  dismissTour,
} = useOnboardingProgress(companyId, onComplete);

// OnboardingStep interface
interface OnboardingStep {
  key: string;
  title: string;
  description: string;
  tab: string;
  isComplete: boolean;
}
```

---

## Pagination Hook

### usePaginatedQuery

Generic hook for paginated Supabase queries.

```typescript
import { usePaginatedQuery } from '@/hooks/usePaginatedQuery';

const {
  data,           // T[]
  isLoading,
  error,
  pagination: {
    page,
    pageSize,
    totalCount,
    totalPages,
  },
  goToPage,       // (page: number) => void
  nextPage,       // () => void
  previousPage,   // () => void
  refresh,        // () => void
  setPageSize,    // (size: number) => void
} = usePaginatedQuery<MyType>({
  tableName: 'rides',
  select: '*, drivers(name)',
  filters: {
    company_id: companyId,
    chiron_status: { in: ['aankomst', 'completed'] },
  },
  orderBy: { column: 'created_at', ascending: false },
  pageSize: 25,
  enabled: true,
});
```

---

## Chiron API

### sendChironRequest

Sends a trip event to the Chiron API (or stores offline).

```typescript
import { sendChironRequest } from '@/lib/chironApi';

const response = await sendChironRequest(
  {
    ritnummer: 'RIT-abc123',
    status: 'vertrek',  // or 'aankomst'
    nummerplaatVoertuig: '1-ABC-123',
    bestuurderspasnummer: '1234567890',
    kboNummerExploitant: '0123456789',
    vertrektijdstip: new Date().toISOString(),
    vertrekpuntLengtegraad: 4.3517,
    vertrekpuntBreedtegraad: 50.8503,
  },
  isOnline  // boolean
);

// Response
interface ChironResponse {
  success: boolean;
  data?: any;
  error?: string;
}
```

### generateRitnummer

Generates a unique trip identifier.

```typescript
import { generateRitnummer } from '@/lib/chironApi';

const ritnummer = generateRitnummer();
// Returns: "RIT-LXYZ123-AB1234" format
```

### syncPendingTrips

Synchronizes offline-stored trips when coming online.

```typescript
import { syncPendingTrips } from '@/lib/chironApi';

const { synced, failed } = await syncPendingTrips();
// synced: number of successfully synced trips
// failed: number of trips that failed to sync
```

---

## Internationalization

### useTranslation

Access translations in components.

```typescript
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t, i18n } = useTranslation();
  
  return (
    <div>
      <h1>{t('manager.dashboard.title')}</h1>
      <p>{t('pagination.showing', { start: 1, end: 10, total: 100 })}</p>
      <button onClick={() => i18n.changeLanguage('fr')}>
        Switch to French
      </button>
    </div>
  );
}
```

### Language Helpers

```typescript
import { 
  supportedLanguages,  // Array of { code, name, flag }
  changeLanguage,      // (lang: 'nl' | 'fr' | 'en') => Promise
  getCurrentLanguage,  // () => 'nl' | 'fr' | 'en'
} from '@/i18n';
```

---

## UI Components

### PaginationControls

Reusable pagination controls component.

```typescript
import { PaginationControls } from '@/components/ui/pagination-controls';

<PaginationControls
  currentPage={1}
  totalPages={10}
  totalCount={100}
  pageSize={25}
  onPageChange={(page) => goToPage(page)}
  onPageSizeChange={(size) => setPageSize(size)}
  pageSizeOptions={[10, 25, 50, 100]}
  isLoading={false}
/>
```

### LanguageSwitcher

Language selection dropdown.

```typescript
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

<LanguageSwitcher 
  variant="ghost"      // 'default' | 'ghost' | 'outline'
  showLabel={false}    // Show current language name
  className=""         // Additional CSS classes
/>
```

### OfflineIndicator

Banner shown when device is offline.

```typescript
import { OfflineIndicator } from '@/components/OfflineIndicator';

// Automatically shows/hides based on online status
<OfflineIndicator />
```

---

## Edge Functions

### chiron-proxy

```http
POST /functions/v1/chiron-proxy

Headers:
  Authorization: Bearer <supabase-jwt>
  Content-Type: application/json

Body:
{
  "ritnummer": "RIT-abc123",
  "status": "vertrek",
  "nummerplaatVoertuig": "1-ABC-123",
  "bestuurderspasnummer": "1234567890",
  "kboNummerExploitant": "0123456789",
  "vertrektijdstip": "2024-01-15T10:30:00Z",
  "vertrekpuntLengtegraad": 4.3517,
  "vertrekpuntBreedtegraad": 50.8503
}

Response:
{
  "success": true,
  "data": {
    "correlationId": "chiron-uuid"
  }
}
```

### chiron-test-ride

```http
POST /functions/v1/chiron-test-ride

Headers:
  Authorization: Bearer <supabase-jwt>
  Content-Type: application/json

Body:
{
  "companyId": "uuid",
  "type": "vertrek"  // or "aankomst"
}

Response:
{
  "success": true,
  "testRide": {
    "id": "uuid",
    "ritnummer": "TEST-xxx",
    "status": "vertrek",
    "success": true
  }
}
```

### create-checkout

```http
POST /functions/v1/create-checkout

Headers:
  Authorization: Bearer <supabase-jwt>
  Content-Type: application/json

Body:
{
  "priceId": "price_xxx",
  "companyId": "uuid",
  "vehicleCount": 5
}

Response:
{
  "url": "https://checkout.stripe.com/..."
}
```

---

## Database RPC Functions

### get_current_user_auth_info

Returns the current user's role and company association.

```sql
SELECT * FROM get_current_user_auth_info();

-- Returns:
-- user_role: app_role
-- user_company_id: uuid
-- user_driver_id: uuid
```

### get_admin_stats

Returns platform-wide statistics (admin only).

```sql
SELECT * FROM get_admin_stats();

-- Returns JSON with:
-- registrations_24h, registrations_7d, registrations_30d
-- pending_registrations, total_companies, active_companies
-- total_vehicles, total_drivers, total_rides
-- revenue_24h, revenue_7d, revenue_30d
```

### get_admin_company_details

Returns detailed company information (admin only).

```sql
SELECT * FROM get_admin_company_details('company-uuid');

-- Returns JSON with:
-- company, vehicles_count, drivers_count, rides_count
-- api_credentials, documents, last_ride
```
