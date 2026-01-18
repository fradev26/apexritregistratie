# APEX Tracker

> Automatische Chiron ritregistratie voor Vlaamse taxibedrijven

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB.svg)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC.svg)](https://tailwindcss.com/)

## 📋 Overzicht

APEX Tracker is een minimalistisch platform waarmee Vlaamse taxibedrijven kunnen voldoen aan de Chiron ritregistratieverplichting. Het platform bestaat uit drie hoofdcomponenten:

1. **Landing Page** (`/`) - Onboarding en registratie voor nieuwe bedrijven
2. **Manager Dashboard** (`/manager`) - Beheer van personeel, voertuigen en ritten
3. **Driver App** (`/driver`) - PWA voor chauffeurs om ritten te registreren

## 🚀 Quick Start

### Vereisten

- Node.js 18+ 
- npm of bun

### Installatie

```bash
# Clone de repository
git clone <repository-url>
cd apex-tracker

# Installeer dependencies
npm install

# Start development server
npm run dev
```

De applicatie draait nu op `http://localhost:5173`

### Environment Variables

De `.env` file wordt automatisch geconfigureerd door Lovable Cloud. Voor lokale ontwikkeling:

```env
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
```

## 🏗️ Architectuur

### Tech Stack

| Technologie | Doel |
|-------------|------|
| **React 18** | UI framework |
| **TypeScript** | Type-safe development |
| **Vite** | Build tool & dev server |
| **Tailwind CSS** | Utility-first styling |
| **shadcn/ui** | Component library |
| **Supabase** | Backend (auth, database, storage) |
| **react-i18next** | Internationalisatie (NL/FR/EN) |
| **Recharts** | Data visualisatie |
| **Capacitor** | Native mobile apps |

### Project Structuur

```
src/
├── components/           # React componenten
│   ├── ui/              # shadcn/ui base components
│   ├── admin/           # Admin dashboard componenten
│   ├── driver/          # Driver app componenten
│   ├── manager/         # Manager dashboard componenten
│   ├── onboarding/      # Landing page componenten
│   └── accessibility/   # A11y hulpcomponenten
├── contexts/            # React Context providers
│   └── AuthContext.tsx  # Authenticatie state management
├── hooks/               # Custom React hooks
│   ├── useAuth.ts       # Auth hook
│   ├── useActiveTrip.ts # Trip state management
│   └── ...
├── i18n/                # Internationalisatie
│   ├── index.ts         # i18n configuratie
│   └── locales/         # Vertalingen (nl.json, fr.json, en.json)
├── integrations/        # Externe integraties
│   └── supabase/        # Supabase client & types
├── lib/                 # Utility functies
│   ├── chironApi.ts     # Chiron API wrapper
│   ├── distance.ts      # GPS afstandsberekening
│   └── offlineStorage.ts # Offline data persistence
├── pages/               # Route pagina's
└── types/               # TypeScript type definities

supabase/
├── functions/           # Edge Functions
│   ├── chiron-proxy/    # Chiron API proxy
│   ├── chiron-test-ride/ # Test fase handler
│   └── ...
├── migrations/          # Database migraties
└── config.toml          # Supabase configuratie
```

## 🔐 Authenticatie

### Rollen

| Rol | Beschrijving | Toegang |
|-----|--------------|---------|
| `platform_admin` | Systeembeheerder | Admin dashboard |
| `company_manager` | Bedrijfsbeheerder | Manager dashboard |
| `driver` | Chauffeur | Driver app |

### Auth Flow

```typescript
import { useAuthContext } from '@/contexts/AuthContext';

function MyComponent() {
  const { user, role, companyId, signIn, signOut } = useAuthContext();
  
  if (!user) return <LoginScreen />;
  if (role === 'driver') return <DriverApp />;
  if (role === 'company_manager') return <ManagerDashboard />;
}
```

## 🌍 Internationalisatie

Ondersteunde talen: Nederlands (standaard), Frans, Engels

```typescript
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t } = useTranslation();
  
  return <h1>{t('manager.dashboard.title')}</h1>;
}
```

### Taal wisselen

```typescript
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

// In je header/footer:
<LanguageSwitcher showLabel />
```

## 📱 Driver App

De Driver App is een Progressive Web App (PWA) met:

- **Minimalistisch design** - Centrale gauge-knop voor START/STOP
- **GPS tracking** - Automatische locatieregistratie
- **Offline support** - Ritten worden lokaal opgeslagen en gesynchroniseerd
- **Live timer** - HH:MM:SS weergave tijdens actieve rit

### Key Hooks

```typescript
// Actieve rit beheren
const { activeTrip, startTrip, endTrip } = useActiveTrip();

// GPS positie
const { getCurrentPosition, isLoading, error } = useGeolocation();

// Online status
const isOnline = useOnlineStatus();
```

## 📊 Manager Dashboard

### Onboarding Flow

Nieuwe managers doorlopen een 6-stappen onboarding:

1. **Bedrijfsgegevens** - KBO, BTW, contactgegevens
2. **API Credentials** - Chiron OAuth2 inloggegevens
3. **Abonnement** - Plan selectie via Stripe
4. **Voertuigen** - Wagenpark registratie
5. **Chauffeurs** - Personeel toevoegen
6. **Toewijzingen** - Chauffeur-voertuig koppelingen

### Post-Onboarding Dashboard

Na onboarding wordt het dashboard getoond met:

- **KPI Cards** - Ritten, omzet, actieve ritten
- **Grafieken** - Dagelijkse/maandelijkse omzet (Recharts)
- **Leaderboard** - Top 5 chauffeurs
- **Realtime updates** - Live rit notificaties

## 🔗 Chiron Integratie

### Test Fase

Voordat productie-toegang wordt verleend, moeten managers 20 testberichten versturen:

```typescript
const { progress, sendTestRide } = useChironTestPhase(companyId);

// Progress: { vertrek: number, aankomst: number, total: number }
// Vereist: 10 complete ritten (vertrek + aankomst = 20 berichten)
```

### API Proxy

Alle Chiron communicatie gaat via de `chiron-proxy` Edge Function:

```typescript
import { sendChironRequest } from '@/lib/chironApi';

const response = await sendChironRequest({
  ritnummer: 'RIT-abc123',
  status: 'vertrek',
  nummerplaatVoertuig: '1-ABC-123',
  // ...
}, isOnline);
```

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### Test Bestanden

- `src/hooks/__tests__/` - Hook unit tests
- `src/test/setup.ts` - Test configuratie

## ♿ Accessibility

De applicatie volgt WCAG 2.1 AA richtlijnen:

- **Skip links** - Keyboard navigatie naar hoofdinhoud
- **ARIA labels** - Screenreader ondersteuning
- **Focus management** - Logische tab-volgorde
- **Live regions** - Dynamische content aankondigingen

```typescript
import { SkipLink, useFocusManagement } from '@/components/accessibility/SkipLink';
```

## 🎨 Design System

### Kleuren (Tailwind tokens)

```css
--primary          /* Primaire actiekleur */
--secondary        /* Secundaire elementen */
--muted            /* Gedempte achtergronden */
--accent           /* Accent highlights */
--destructive      /* Fout/verwijder acties */
```

### Componenten

Alle UI componenten zijn gebaseerd op shadcn/ui en aanpasbaar via:

- `src/components/ui/` - Base componenten
- `src/index.css` - CSS variabelen
- `tailwind.config.ts` - Tailwind configuratie

## 📦 Deployment

### Lovable (Aanbevolen)

1. Open het project in Lovable
2. Klik op **Share → Publish**
3. (Optioneel) Koppel een custom domain

### Self-Hosting

```bash
# Build voor productie
npm run build

# Preview productie build
npm run preview
```

De `dist/` folder kan gedeployed worden naar elke statische hosting provider.

## 🔧 Edge Functions

| Functie | Doel |
|---------|------|
| `chiron-proxy` | Proxy naar Chiron API |
| `chiron-test-ride` | Test fase berichten |
| `create-checkout` | Stripe checkout sessie |
| `customer-portal` | Stripe klantportaal |
| `stripe-webhook` | Stripe event handler |
| `onboarding-chat` | AI onboarding assistent |
| `send-*-email` | Transactionele emails |

## 📄 Licentie

Alle rechten voorbehouden © APEX Tracker

## 🤝 Support

- **WhatsApp**: Via floating button op de website
- **Email**: Via contactformulier
- **Documentatie**: https://docs.apextracker.be (coming soon)
