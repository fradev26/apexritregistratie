import { describe, it, expect } from 'vitest';
import { shouldEnableSessionTimeout } from '@/lib/sessionTimeoutPolicy';

describe('shouldEnableSessionTimeout', () => {
  it('logt chauffeurs nooit automatisch uit, ook zonder actieve rit', () => {
    expect(shouldEnableSessionTimeout({ hasUser: true, role: 'driver', hasActiveTrip: false })).toBe(false);
  });
  it('managers zonder actieve rit krijgen de timeout', () => {
    expect(shouldEnableSessionTimeout({ hasUser: true, role: 'company_manager', hasActiveTrip: false })).toBe(true);
  });
  it('geen timeout tijdens een actieve rit', () => {
    expect(shouldEnableSessionTimeout({ hasUser: true, role: 'company_manager', hasActiveTrip: true })).toBe(false);
  });
  it('geen timeout zonder gebruiker', () => {
    expect(shouldEnableSessionTimeout({ hasUser: false, role: null, hasActiveTrip: false })).toBe(false);
  });
});
