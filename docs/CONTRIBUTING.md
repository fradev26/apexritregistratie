# Contributing to APEX Tracker

Bedankt voor je interesse in het bijdragen aan APEX Tracker! Dit document beschrijft de richtlijnen voor bijdragen.

## 🚀 Aan de slag

### Development Setup

1. Clone de repository
2. Installeer dependencies: `npm install`
3. Start de development server: `npm run dev`
4. Open `http://localhost:5173`

### Code Standaarden

We volgen deze standaarden:

- **TypeScript**: Strict mode, geen `any` types waar mogelijk
- **React**: Functional components met hooks
- **Styling**: Tailwind CSS utility classes, design tokens uit `index.css`
- **Formatting**: ESLint configuratie wordt automatisch toegepast

## 📁 Project Structuur

```
src/
├── components/       # React componenten
│   ├── ui/          # Base UI componenten (shadcn/ui)
│   └── [feature]/   # Feature-specifieke componenten
├── contexts/        # React Context providers
├── hooks/           # Custom React hooks
├── i18n/            # Vertalingen
├── lib/             # Utility functies
├── pages/           # Route pagina's
└── types/           # TypeScript types
```

## 🎨 Code Style Guidelines

### Componenten

```typescript
// ✅ Goed: Functional component met TypeScript
interface ButtonProps {
  variant?: 'primary' | 'secondary';
  children: React.ReactNode;
  onClick?: () => void;
}

export function Button({ variant = 'primary', children, onClick }: ButtonProps) {
  return (
    <button 
      className={cn('btn', variant === 'primary' && 'btn-primary')}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// ❌ Vermijd: Class components, any types
```

### Hooks

```typescript
// ✅ Goed: Custom hook met duidelijke return type
export function useMyHook(): {
  data: MyType[];
  isLoading: boolean;
  refresh: () => void;
} {
  // implementation
}

// ❌ Vermijd: Hooks zonder return type, te veel state in één hook
```

### Styling

```typescript
// ✅ Goed: Semantic tokens
<div className="bg-background text-foreground border-border" />

// ❌ Vermijd: Directe kleuren
<div className="bg-white text-black border-gray-200" />
```

### Internationalisatie

```typescript
// ✅ Goed: Vertalingen via i18n
const { t } = useTranslation();
<h1>{t('manager.dashboard.title')}</h1>

// ❌ Vermijd: Hardcoded tekst
<h1>Dashboard</h1>
```

## 🧪 Testing

### Unit Tests schrijven

```typescript
// src/hooks/__tests__/useMyHook.test.ts
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { useMyHook } from '../useMyHook';

describe('useMyHook', () => {
  it('should return initial state', () => {
    const { result } = renderHook(() => useMyHook());
    
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toEqual([]);
  });

  it('should update state on action', async () => {
    const { result } = renderHook(() => useMyHook());
    
    await act(async () => {
      result.current.refresh();
    });
    
    expect(result.current.isLoading).toBe(false);
  });
});
```

### Tests uitvoeren

```bash
npm test              # Run alle tests
npm run test:watch    # Watch mode
npm run test:coverage # Met coverage rapport
```

## 📝 Commit Messages

We volgen [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add new driver leaderboard component
fix: resolve GPS permission issue on iOS
docs: update API documentation
style: format code with prettier
refactor: simplify auth cache logic
test: add unit tests for useActiveTrip
chore: update dependencies
```

## 🔀 Pull Request Process

1. **Branch aanmaken**
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Wijzigingen maken**
   - Schrijf tests voor nieuwe functionaliteit
   - Update documentatie waar nodig
   - Voeg vertalingen toe voor nieuwe tekst

3. **Commit & Push**
   ```bash
   git add .
   git commit -m "feat: add new feature"
   git push origin feature/my-feature
   ```

4. **Pull Request openen**
   - Beschrijf wat je hebt gewijzigd
   - Link naar gerelateerde issues
   - Voeg screenshots toe voor UI wijzigingen

5. **Review**
   - Wacht op review feedback
   - Pas wijzigingen toe indien nodig

## 🐛 Bug Reports

Bij het rapporteren van bugs, voeg toe:

- **Beschrijving**: Wat gaat er mis?
- **Stappen om te reproduceren**: 1, 2, 3...
- **Verwacht gedrag**: Wat zou er moeten gebeuren?
- **Actueel gedrag**: Wat gebeurt er daadwerkelijk?
- **Screenshots**: Indien van toepassing
- **Browser/Device**: Chrome 120, iPhone 15, etc.

## 💡 Feature Requests

Voor feature requests:

- **Probleem**: Welk probleem los je op?
- **Oplossing**: Hoe zou de feature werken?
- **Alternatieven**: Zijn er andere mogelijkheden?
- **Context**: Aanvullende informatie

## 📋 Checklist voor Contributors

Voor je een PR opent:

- [ ] Code volgt de style guidelines
- [ ] Tests zijn geschreven en slagen
- [ ] Documentatie is bijgewerkt
- [ ] Vertalingen zijn toegevoegd (NL/FR/EN)
- [ ] Geen console.log statements (behalve voor logging)
- [ ] TypeScript heeft geen errors
- [ ] ESLint heeft geen warnings

## 🔐 Security

Rapporteer beveiligingsproblemen niet publiek. Stuur een email naar security@apextracker.be.

## 📜 Licentie

Door bij te dragen ga je akkoord dat je bijdragen onder dezelfde licentie als het project worden vrijgegeven.

---

Bedankt voor je bijdrage! 🎉
