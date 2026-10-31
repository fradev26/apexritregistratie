import { describe, it, expect } from 'vitest';
import { billingDismissalKey } from '../billingSession';
const token = (session: string, refresh = 0) => `header.${btoa(JSON.stringify({ session_id: session, iat: refresh }))}.signature`;
describe('billing grace dismissal per login session', () => {
  it('survives token refresh within one login', () => expect(billingDismissalKey('company', 'manager', token('login-a', 2))).toBe(billingDismissalKey('company', 'manager', token('login-a', 1))));
  it('new login has a different dismissal key', () => expect(billingDismissalKey('company', 'manager', token('login-b'))).not.toBe(billingDismissalKey('company', 'manager', token('login-a'))));
  it('does not carry over to another company', () => expect(billingDismissalKey('second', 'manager', token('login-a'))).not.toBe(billingDismissalKey('first', 'manager', token('login-a'))));
});