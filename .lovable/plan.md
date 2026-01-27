
# Responsive-First UX Strategy for APEX Tracker

## Current State Analysis

The existing website has basic responsive breakpoints (md, lg, xl) but treats responsive design as "resizing" rather than true behavioral adaptation. Key issues identified:

1. **Mobile**: Hero section has too much content above-the-fold, no sticky CTA, forms not stepped
2. **Tablet**: Layouts scale but don't restructure - pricing cards become cramped
3. **All devices**: Same content hierarchy regardless of user mindset
4. **No device-specific messaging**: Same copy length across all viewports

---

## Implementation Strategy

### Phase 1: Device Detection & Responsive Hook Enhancement

**File**: `src/hooks/use-mobile.tsx`

Extend the existing hook to support granular breakpoints:
- Mobile: < 768px
- Tablet: 768px - 1024px  
- Laptop: 1024px - 1440px
- Desktop: > 1440px

```typescript
// New exports:
export function useIsMobile() // < 768px
export function useIsTablet() // 768px - 1024px
export function useIsLaptop() // 1024px - 1440px
export function useIsDesktop() // > 1440px
export function useDeviceType() // Returns 'mobile' | 'tablet' | 'laptop' | 'desktop'
```

---

### Phase 2: Mobile-First Hero Section

**File**: `src/components/onboarding/HeroSection.tsx`

**Mobile Changes (< 768px)**:
- Above-the-fold content answers 3 questions in < 3 seconds:
  1. "Chiron-ritregistratie is verplicht" (legal requirement)
  2. "Risico: boetes tot €500, schorsing vergunning" (consequence)
  3. "Automatische registratie bij elke rit" (solution)
- Single dominant CTA button
- Hide company credentials below fold on mobile
- Shorter headline: "Chiron is verplicht. Wij regelen het."

**Desktop Changes (> 1024px)**:
- Full headline with more detail
- Company credentials visible in hero
- Side-by-side layout with trust indicators

```text
MOBILE ABOVE-THE-FOLD:
┌─────────────────────────────────┐
│  APEX Tracker                   │
│                                 │
│  "Chiron is verplicht.          │
│   Wij regelen het."             │
│                                 │
│  ⚠️ Risico: €500 + schorsing    │
│                                 │
│  [Vraag een demo aan]           │
└─────────────────────────────────┘
```

---

### Phase 3: Sticky Mobile CTA

**File**: `src/components/onboarding/MobileStickyCTA.tsx` (NEW)

Creates a persistent CTA bar at bottom of mobile screens:
- Appears after scrolling past hero
- Contains single primary CTA: "Demo aanvragen"
- Hides when user reaches form section
- Respects iOS safe area (pb-safe)
- ~56px height, glass effect background

```text
STICKY CTA (Mobile only):
┌─────────────────────────────────┐
│                                 │
│  [  Demo aanvragen  →  ]        │
│                                 │
└─────────────────────────────────┘
```

---

### Phase 4: Section Content Hierarchy Per Device

**Strategy**: Create a `ResponsiveContent` wrapper component that shows/hides/reorders content based on device.

**File**: `src/components/responsive/ResponsiveContent.tsx` (NEW)

```typescript
interface ResponsiveContentProps {
  mobile?: React.ReactNode;
  tablet?: React.ReactNode;
  desktop?: React.ReactNode;
  fallback: React.ReactNode;
}
```

---

### Phase 5: Mobile Section Optimizations

#### 5.1 Navbar Mobile Menu

**File**: `src/components/onboarding/Navbar.tsx`

Add hamburger menu for mobile with:
- Full-screen overlay
- Large touch targets (min 48px)
- Clear visual hierarchy
- Login dropdown accessible

#### 5.2 InspectionTimeline Collapse

**File**: `src/components/onboarding/InspectionTimeline.tsx`

Mobile: 
- Convert horizontal timeline to vertical stepper
- Show only step titles initially
- Expand descriptions on tap
- Reduce icon sizes

#### 5.3 ProblemSection Mobile

**File**: `src/components/onboarding/ProblemSection.tsx`

Mobile:
- Show only 3 most critical problems initially
- Add "Meer tonen" expand button
- Consequences box remains fully visible

#### 5.4 Pricing Cards Mobile

**File**: `src/components/onboarding/PricingSection.tsx`

Mobile:
- Show only recommended plan by default
- Add horizontal scroll indicator for other plans
- Remove price calculator on mobile (too complex)
- Simplify to: "Vanaf €39,95/voertuig/maand"

Tablet:
- 2-column grid instead of 4
- Ensure adequate spacing between cards

#### 5.5 Features Preview Mobile

**File**: `src/components/onboarding/FeaturesPreview.tsx`

Mobile:
- Replace laptop mockup with cropped/annotated screenshot
- Add callout annotations pointing to key features
- Remove decorative phone mockups
- Keep only essential feature list (4 items max)

#### 5.6 Testimonials Mobile

**File**: `src/components/onboarding/TestimonialsSection.tsx`

Mobile:
- Show 1 testimonial prominently
- Horizontal swipe for others
- Add pagination dots
- Reduce quote text size

#### 5.7 FAQ Mobile

**File**: `src/components/onboarding/FAQSection.tsx`

Mobile:
- Show only top 5 most relevant questions
- Add "Alle vragen bekijken" link to expanded view
- Accordion already works well

---

### Phase 6: Form Step Wizard

**File**: `src/components/onboarding/DemoRequestForm.tsx`

Convert to stepped form on mobile:
- Step 1: Name + Email (quick commitment)
- Step 2: Phone + Fleet Size
- Show progress indicator
- Add reassurance text at each step

```text
STEP 1:                    STEP 2:
┌────────────────────┐    ┌────────────────────┐
│  ━━━━━ ○          │    │  ━━━━━━━━━━━━      │
│  Stap 1 van 2      │    │  Stap 2 van 2      │
│                    │    │                    │
│  Naam: [_______]   │    │  Tel: [_________]  │
│  Email: [______]   │    │  Vloot: [▾ 1-3 ]   │
│                    │    │                    │
│  [Volgende →]      │    │  [Verstuur]        │
│                    │    │                    │
│  🔒 Geen spam      │    │  ← Terug           │
└────────────────────┘    └────────────────────┘
```

---

### Phase 7: Typography & Spacing Scale

**File**: `src/index.css`

Add responsive typography utilities:
```css
/* Mobile-first text scale */
.text-hero-mobile { font-size: 1.75rem; line-height: 1.2; }
.text-hero-tablet { font-size: 2.25rem; line-height: 1.2; }
.text-hero-desktop { font-size: 3rem; line-height: 1.1; }

/* Optimal line length per viewport */
.prose-mobile { max-width: 100%; }
.prose-tablet { max-width: 65ch; }
.prose-desktop { max-width: 75ch; }
```

---

### Phase 8: Touch Target Optimization

**Global changes across all components**:
- Minimum touch target: 44px × 44px (Apple HIG)
- Adequate spacing between interactive elements: 8px minimum
- No interactions dependent on hover only
- Clear focus states for accessibility

---

### Phase 9: i18n Device-Specific Messaging

**Files**: `src/i18n/locales/nl.json`, `en.json`, `fr.json`

Add device-specific copy keys:
```json
{
  "hero": {
    "headline": {
      "mobile": "Chiron is verplicht. Wij regelen het.",
      "default": "Chiron-ritregistratie is verplicht. Wij zorgen dat u altijd correct geregistreerd staat."
    }
  }
}
```

Create helper hook `useResponsiveTranslation()` that selects appropriate key based on device.

---

### Phase 10: Screenshot Annotations

**File**: `src/components/onboarding/AnnotatedScreenshot.tsx` (NEW)

For mobile/tablet:
- Cropped version of dashboard screenshot
- Overlay callout bubbles pointing to key features
- Numbered annotations with short labels
- Never decorative - always explains something

---

### Phase 11: Section Checkpoints

**File**: `src/components/onboarding/SectionDivider.tsx` (NEW)

Add visual checkpoint dividers between major sections on mobile:
- Summary of what user just learned
- Teaser of what comes next
- Optional CTA to skip to form

```text
CHECKPOINT EXAMPLE:
┌─────────────────────────────────┐
│  ✓ U begrijpt het risico        │
│                                 │
│  Volgende: Hoe wij het oplossen │
│                                 │
│  [Direct naar aanvraag →]       │
└─────────────────────────────────┘
```

---

### Phase 12: Desktop Content Width Constraint

**File**: `src/pages/OnboardingPage.tsx`

Add max-width constraint for large screens:
```tsx
<div className="max-w-[1400px] mx-auto">
  {/* All sections */}
</div>
```

Prevents text stretching across full width on large monitors.

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/hooks/use-mobile.tsx` | Add tablet/laptop/desktop hooks |
| `src/pages/OnboardingPage.tsx` | Add max-width, section ordering logic |
| `src/components/onboarding/HeroSection.tsx` | Device-specific headlines, mobile layout |
| `src/components/onboarding/Navbar.tsx` | Mobile hamburger menu |
| `src/components/onboarding/InspectionTimeline.tsx` | Collapsible mobile timeline |
| `src/components/onboarding/ProblemSection.tsx` | Expandable problems list |
| `src/components/onboarding/PricingSection.tsx` | Mobile card swiper, hide calculator |
| `src/components/onboarding/FeaturesPreview.tsx` | Annotated screenshots, remove decorative |
| `src/components/onboarding/TestimonialsSection.tsx` | Mobile carousel |
| `src/components/onboarding/FAQSection.tsx` | Limited questions on mobile |
| `src/components/onboarding/DemoRequestForm.tsx` | Step wizard on mobile |
| `src/components/onboarding/Footer.tsx` | Simplified mobile footer |
| `src/index.css` | Responsive typography, spacing |
| `src/i18n/locales/nl.json` | Device-specific copy |
| `src/i18n/locales/en.json` | Device-specific copy |
| `src/i18n/locales/fr.json` | Device-specific copy |

## New Files to Create

| File | Purpose |
|------|---------|
| `src/components/onboarding/MobileStickyCTA.tsx` | Sticky bottom CTA bar |
| `src/components/responsive/ResponsiveContent.tsx` | Device-aware content wrapper |
| `src/components/onboarding/AnnotatedScreenshot.tsx` | Screenshot with callouts |
| `src/components/onboarding/SectionDivider.tsx` | Checkpoint dividers |
| `src/components/onboarding/MobileNavMenu.tsx` | Full-screen mobile menu |

---

## Success Validation

After implementation, test with these mental models:

**Mobile user (stressed taxi owner on phone)**:
> "In 3 seconds I understood: Chiron is mandatory, I risk fines, this app solves it automatically. Clear."

**Tablet user (evaluating at home)**:
> "The pricing is readable, I can compare plans, the testimonials feel real, the screenshots explain the product."

**Laptop user (making business decision)**:
> "The problem-solution flow makes sense, I see proof of reliability, I understand exactly what happens when I sign up."

**Desktop user (deep validation)**:
> "This looks like a serious company, the legal pages are there, the technical explanations are thorough, I trust them."

---

## Technical Notes

- All responsive changes use CSS-first approach where possible (Tailwind breakpoints)
- JavaScript hooks only for complex behavioral changes (content reordering, carousels)
- SSR-safe: useEffect for window measurements, initial render uses mobile-first defaults
- Performance: Lazy load non-critical mobile images
- Accessibility: All interactive elements have visible focus states, proper ARIA labels

