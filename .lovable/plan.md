
# Plan: Fix Background Theme, Free Trial Button, and Logo Issues

## Issues Identified

Based on the screenshot from `apextracker.be`, there are three problems:

1. **White Background**: The dark theme isn't applied - showing light theme instead
2. **Free Trial Button Issue**: Button shows "€0.00/maand" which is incorrect, and clicking may not work
3. **Missing Logo**: Only an empty circle/outline shows instead of the APEX logo

---

## Root Cause Analysis

### Issue 1: Theme (White Background)
The theme is configured correctly in `App.tsx` with `defaultTheme="dark"`, but the production site shows light mode. This could be a theme persistence issue or the subdomain detection is affecting theme initialization.

### Issue 2: Free Trial Button
The button displays "Start 7 dagen gratis - €0.00/maand" which suggests:
- Missing translation key `manager.subscription.activateSubscription`
- Or the pricing calculation is returning 0

Checking the code, the button text should be `t('manager.subscription.activateSubscription')` which may be missing from the Dutch translation file.

### Issue 3: Missing Logo
The logo is imported from `@/assets/apex-logo.png` but displays as an empty circle. This suggests:
- The image file might be corrupted
- Bundling issue in production
- The image might have transparency issues

---

## Fixes To Implement

### Step 1: Verify and Fix Translation Keys
Add missing translation keys for the subscription button text in all language files if not present.

### Step 2: Add Logo Fallback
Add a fallback mechanism for the logo in case the image fails to load, showing text-only branding as backup.

### Step 3: Investigate Theme Issues
The theme should default to dark. Check if there's a localStorage conflict or if the `enableSystem={false}` setting is being overridden somewhere.

---

## Technical Implementation

### File Changes:

1. **`src/i18n/locales/nl.json`** - Verify/add `manager.subscription.activateSubscription` translation key

2. **`src/components/onboarding/Navbar.tsx`** - Add onError fallback for the logo image

3. **`src/components/manager/ManagerLayout.tsx`** - Add onError fallback for the logo image

4. **Investigate Theme Storage** - Check if localStorage theme value is interfering

---

## Testing Checklist

After implementing:
- [ ] Verify logo displays correctly (with fallback if image fails)
- [ ] Verify "Start 7 dagen gratis" button shows correct price
- [ ] Verify clicking the button opens Stripe checkout
- [ ] Verify dark theme is applied by default on fresh visits
- [ ] Test on mobile viewport size
