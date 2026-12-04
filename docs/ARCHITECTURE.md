# APEX Tracker - Architectuur Documentatie

## Overzicht

Dit document beschrijft de technische architectuur van APEX Tracker, een platform voor Chiron ritregistratie voor Vlaamse taxibedrijven.

## Systeemdiagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          FRONTEND (React)                           │
├─────────────────┬──────────────────────┬───────────────────────────┤
│   Landing Page  │   Manager Dashboard  │      Driver App (PWA)     │
│        /        │       /manager       │         /driver           │
└────────┬────────┴──────────┬───────────┴─────────────┬─────────────┘
         │                   │                         │
         └───────────────────┼─────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPABASE (Lovable Cloud)                         │
├─────────────────┬──────────────────────┬───────────────────────────┤
│   Auth Service  │   PostgreSQL DB      │   Edge Functions          │
│                 │                      │                           │
│ • Email/Pass    │ • companies          │ • chiron-proxy            │
│ • Session Mgmt  │ • drivers            │ • chiron-test-ride        │
│ • RLS Policies  │ • vehicles           │ • create-checkout         │
│                 │ • rides              │ • stripe-webhook          │
│                 │ • assignments        │                           │
└────────┬────────┴──────────┬───────────┴─────────────┬─────────────┘
         │                   │                         │
         ▼                   ▼                         ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────────────┐
│  User Sessions  │ │   Data Storage  │ │     External Services       │
│                 │ │                 │ │                             │
│ • JWT Tokens    │ │ • Realtime      │ │ • Chiron API (Vlaanderen)   │
│ • Role-based    │ │ • Row Level     │ │ • Stripe (Payments)         │
│   Access        │ │   Security      │ │ • Resend (Email)            │
└─────────────────┘ └─────────────────┘ └─────────────────────────────┘
```

## Authenticatie Architectuur

### Auth Context Pattern

```typescript
// Centralized auth state management
AuthProvider (src/contexts/AuthContext.tsx)
    │
    ├── Manages: user, session, role, companyId, driverId
    │
    ├── Uses: SECURITY DEFINER RPC (get_current_user_auth_info)
    │         └── Bypasses RLS for initial auth fetch
    │
    ├── Caching: Module-level cache with version invalidation
    │            └── TTL: 60 seconds
    │            └── Cleared on: logout, manual invalidation
    │
    └── Events: onAuthStateChange listener
                ├── INITIAL_SESSION → Primary auth source
                ├── SIGNED_IN → Update state
                ├── SIGNED_OUT → Clear cache & state
                └── TOKEN_REFRESHED → Ignored (no state change)
```

### Role-Based Access Control

```sql
-- Database roles (app_role enum)
'platform_admin'   -- System administrators
'company_manager'  -- Company managers
'driver'           -- Taxi drivers

-- RLS policies use:
auth.uid() = user_id                    -- Direct ownership
get_user_company_id(auth.uid()) = company_id  -- Company membership
has_role(auth.uid(), 'platform_admin')  -- Admin access
```

## Database Schema

### Core Tables

```
companies
├── id (UUID, PK)
├── name, kbo_number, btw_number
├── contact_email, contact_phone
├── onboarding_completed_at
├── selected_plan_id → pricing_plans
└── status (entity_status enum)

drivers
├── id (UUID, PK)
├── company_id → companies
├── user_id → auth.users
├── name, email
├── bestuurderspasnummer
└── status

vehicles
├── id (UUID, PK)
├── company_id → companies
├── nummerplaat
├── brand, model
└── status

rides
├── id (UUID, PK)
├── company_id → companies
├── driver_id → drivers
├── vehicle_id → vehicles
├── ritnummer
├── chiron_status ('vertrek' | 'aankomst')
├── start_time, end_time
├── start_lat, start_lng, end_lat, end_lng
├── distance, cost
└── chiron_correlation_id

assignments
├── id (UUID, PK)
├── driver_id → drivers
├── vehicle_id → vehicles
├── start_date, end_date
└── is_active
```

### Realtime Subscriptions

```typescript
// Manager Dashboard - Ride updates
supabase
  .channel(`rides-${companyId}`)
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'rides',
    filter: `company_id=eq.${companyId}`
  }, callback)
  .subscribe();
```

## Edge Functions

### chiron-proxy

Proxies requests to the Chiron API with proper authentication.

```
Request Flow:
1. Client sends ride data
2. Edge function retrieves encrypted credentials
3. Decrypts using CREDENTIALS_ENCRYPTION_KEY
4. Obtains OAuth2 token from Chiron
5. Forwards request to Chiron API
6. Stores result in database
7. Returns response to client
```

### chiron-test-ride

Handles the mandatory test phase (20 messages) before production access.

```
Validation Rules:
- 10 complete rides required (vertrek + aankomst each)
- Uses TEST environment (mow-acc.api.vlaanderen.be)
- Tracks progress in chiron_test_rides table
- Blocks production until threshold met
```

## State Management

### Client-Side State

```
┌──────────────────────────────────────────────────────────┐
│                    React State Layers                     │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  AuthContext        Global auth state                    │
│       │                                                  │
│       ▼                                                  │
│  React Query        Server state caching                 │
│       │             (implicit via Supabase)              │
│       ▼                                                  │
│  Local State        Component-level UI state             │
│       │                                                  │
│       ▼                                                  │
│  IndexedDB          Offline trip storage                 │
│                     (src/lib/offlineStorage.ts)          │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

### Offline Support (Driver App)

```typescript
// Offline trip storage flow
1. Trip started offline
   └── savePendingTrip(trip) → IndexedDB

2. Device comes online
   └── syncPendingTrips()
       ├── getPendingTrips() → Read from IndexedDB
       ├── sendChironRequest() → Send each to server
       └── deletePendingTrip() → Clear synced trips
```

## Performance Optimizations

### Query Pagination

```typescript
// usePaginatedQuery hook
- Server-side pagination (avoids 1000-row Supabase limit)
- Page caching (prevents redundant fetches)
- Filter change detection (auto-clears cache)
```

### Auth Cache

```typescript
// Module-level cache with versioning
- TTL: 60 seconds
- Version incremented on invalidation
- Prevents redundant RPC calls
- Cleared on logout/manual refresh
```

### Debounced Search

```typescript
// RidesTab search
- 300ms debounce before API call
- Resets to page 1 on search change
- Server-side filtering via Supabase
```

## Security Considerations

### Row Level Security (RLS)

All tables have RLS enabled with policies for:
- **SELECT**: Users can only read their company's data
- **INSERT**: Users can only insert for their company
- **UPDATE**: Limited to own records or admin
- **DELETE**: Restricted or admin-only

### Credential Encryption

```typescript
// API credentials stored encrypted
- AES-256-GCM encryption
- Key stored as Edge Function secret
- Decrypted only in Edge Functions
- Never exposed to client
```

### Session Management

```typescript
// SessionTimeoutProvider
- 30-minute inactivity timeout
- Warning dialog before logout
- Activity tracking (mouse, keyboard, touch)
```

## Monitoring & Debugging

### Console Logging

```typescript
// Auth events logged with prefix
console.log('[AuthContext] Event:', details);

// Chiron API errors
console.error('[ChironAPI] Error:', error);
```

### Error Boundaries

```typescript
// Global error boundary in App.tsx
<ErrorBoundary>
  <App />
</ErrorBoundary>

// Features:
- Catches render errors
- Shows user-friendly fallback
- Collapsible technical details
- Reset/reload options
```

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Lovable Platform                      │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐ │
│  │   Preview   │    │  Published  │    │   Custom    │ │
│  │   (*.lovable│    │   (*.lovable│    │   Domain    │ │
│  │    .app)    │    │    .app)    │    │             │ │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘ │
│         │                  │                  │         │
│         └──────────────────┼──────────────────┘         │
│                            │                            │
│                            ▼                            │
│  ┌─────────────────────────────────────────────────────┐│
│  │              Static Asset Hosting (CDN)             ││
│  │                                                     ││
│  │  • Vite-built React app                             ││
│  │  • Optimized bundles                                ││
│  │  • Image compression                                ││
│  └─────────────────────────────────────────────────────┘│
│                            │                            │
│                            ▼                            │
│  ┌─────────────────────────────────────────────────────┐│
│  │               Lovable Cloud (Supabase)              ││
│  │                                                     ││
│  │  • Managed PostgreSQL                               ││
│  │  • Edge Functions (Deno)                            ││
│  │  • Auth service                                     ││
│  │  • Realtime subscriptions                           ││
│  └─────────────────────────────────────────────────────┘│
│                                                         │
└─────────────────────────────────────────────────────────┘
```
