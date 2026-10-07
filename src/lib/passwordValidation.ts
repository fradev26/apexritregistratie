/**
 * Single source of truth for password rules.
 * MUST match backend regex in edge function create-manager-user (other account flows use invite/recovery links).
 */

export type PasswordRuleKey = 'minLength' | 'uppercase' | 'lowercase' | 'digit';

export interface PasswordRule {
  key: PasswordRuleKey;
  test: (pwd: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { key: 'minLength', test: (pwd) => pwd.length >= 8 },
  { key: 'uppercase', test: (pwd) => /[A-Z]/.test(pwd) },
  { key: 'lowercase', test: (pwd) => /[a-z]/.test(pwd) },
  { key: 'digit', test: (pwd) => /[0-9]/.test(pwd) },
];

export function validatePassword(pwd: string): { valid: boolean; failedKey: PasswordRuleKey | null } {
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(pwd)) {
      return { valid: false, failedKey: rule.key };
    }
  }
  return { valid: true, failedKey: null };
}

export function isPasswordValid(pwd: string): boolean {
  return validatePassword(pwd).valid;
}

export type AuthErrorKey = 'pwned' | 'weakPassword' | 'samePassword' | 'genericAuthError';

/**
 * Map Supabase auth / edge function error messages to a stable i18n key under
 * `auth.resetPasswordPage.validation.<key>`.
 */
export function mapAuthErrorToKey(error: unknown): AuthErrorKey {
  const msg = extractMessage(error).toLowerCase();
  if (!msg) return 'genericAuthError';

  // Supabase HIBP / leaked password
  if (
    msg.includes('pwned') ||
    msg.includes('leaked') ||
    msg.includes('data breach') ||
    msg.includes('compromised') ||
    msg.includes('found in') ||
    msg.includes('hibp')
  ) {
    return 'pwned';
  }

  // Same password
  if (msg.includes('same password') || msg.includes('different from the old') || msg.includes('new password should be different')) {
    return 'samePassword';
  }

  // Weak / format
  if (
    msg.includes('weak') ||
    msg.includes('at least 8') ||
    msg.includes('uppercase') ||
    msg.includes('lowercase') ||
    msg.includes('digit') ||
    msg.includes('password should')
  ) {
    return 'weakPassword';
  }

  return 'genericAuthError';
}

function extractMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const e = error as Record<string, unknown>;
    if (typeof e.message === 'string') return e.message;
    if (typeof e.error === 'string') return e.error;
    if (e.error && typeof e.error === 'object' && typeof (e.error as any).message === 'string') {
      return (e.error as any).message;
    }
  }
  return '';
}
