import { describe, it, expect } from 'vitest';
import { validatePassword, isPasswordValid, mapAuthErrorToKey, PASSWORD_RULES } from '../passwordValidation';

describe('passwordValidation', () => {
  it('rejects too short', () => {
    expect(validatePassword('Aa1')).toEqual({ valid: false, failedKey: 'minLength' });
  });

  it('rejects missing uppercase', () => {
    expect(validatePassword('abcdefg1')).toEqual({ valid: false, failedKey: 'uppercase' });
  });

  it('rejects missing lowercase', () => {
    expect(validatePassword('ABCDEFG1')).toEqual({ valid: false, failedKey: 'lowercase' });
  });

  it('rejects missing digit', () => {
    expect(validatePassword('Abcdefgh')).toEqual({ valid: false, failedKey: 'digit' });
  });

  it('accepts valid password', () => {
    expect(isPasswordValid('Abcdefg1')).toBe(true);
  });

  it('exposes 4 rules', () => {
    expect(PASSWORD_RULES).toHaveLength(4);
  });
});

describe('mapAuthErrorToKey', () => {
  it('maps HIBP / pwned messages', () => {
    expect(mapAuthErrorToKey({ message: 'Password has been pwned' })).toBe('pwned');
    expect(mapAuthErrorToKey({ message: 'found in data breach' })).toBe('pwned');
    expect(mapAuthErrorToKey('leaked password')).toBe('pwned');
  });

  it('maps same-password messages', () => {
    expect(mapAuthErrorToKey({ message: 'New password should be different from the old password' })).toBe('samePassword');
  });

  it('maps weak password messages', () => {
    expect(mapAuthErrorToKey({ message: 'Password should be at least 8 characters' })).toBe('weakPassword');
  });

  it('falls back to generic', () => {
    expect(mapAuthErrorToKey({ message: 'something else' })).toBe('genericAuthError');
    expect(mapAuthErrorToKey(null)).toBe('genericAuthError');
  });

  it('handles nested error objects', () => {
    expect(mapAuthErrorToKey({ error: { message: 'pwned' } })).toBe('pwned');
  });
});
