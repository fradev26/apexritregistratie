/**
 * Helpers to read the JSON body of a failed supabase.functions.invoke() call.
 *
 * When an edge function answers with a non-2xx status, the Supabase client
 * populates `error` (a FunctionsHttpError) and leaves `data` as null. The
 * structured payload we return from our functions ({ error, code, details })
 * is only reachable through error.context.json(). Without reading it, callers
 * fall back to a generic message and the user never learns the real cause.
 */

export interface FunctionErrorPayload {
  error?: string;
  code?: string;
  details?: string;
  message?: string;
}

/** Try to read the JSON body from a FunctionsHttpError. Never throws. */
export async function readFunctionError(error: unknown): Promise<FunctionErrorPayload | null> {
  if (!error || typeof error !== 'object') return null;

  const context = (error as { context?: unknown }).context;

  // Response-like object (FunctionsHttpError)
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body = await (context as Response).clone().json();
      if (body && typeof body === 'object') return body as FunctionErrorPayload;
    } catch {
      // body was not JSON — fall through
    }
    try {
      const text = await (context as Response).clone().text();
      if (text) return { error: text };
    } catch {
      // ignore
    }
  }

  // Already a plain object body
  if (context && typeof context === 'object') {
    const c = context as FunctionErrorPayload;
    if (c.error || c.code) return c;
  }

  const message = (error as { message?: string }).message;
  return message ? { error: message } : null;
}

/**
 * Normalise an edge-function failure into a stable code we can translate.
 * Combines an explicit `code` field with keyword matching on the message.
 */
export function normalizeCredentialErrorCode(payload: FunctionErrorPayload | null): string | null {
  if (!payload) return null;

  const explicit = (payload.code || '').toLowerCase();
  if (explicit) {
    if (explicit === 'pwned' || explicit === 'password_compromised') return 'pwned';
    if (explicit === 'weak' || explicit === 'weak_password') return 'weak';
    if (explicit === 'email_exists' || explicit === 'email_already_exists') return 'email_exists';
    if (explicit === 'email_linked') return 'email_linked';
    if (explicit === 'cross_company_conflict') return 'cross_company_conflict';
    if (explicit === 'password_update_failed') return 'password_update_failed';
    return explicit;
  }

  const msg = `${payload.error || ''} ${payload.message || ''}`.toLowerCase();
  if (!msg) return null;

  if (
    msg.includes('pwned') ||
    msg.includes('leaked') ||
    msg.includes('data breach') ||
    msg.includes('compromised') ||
    msg.includes('hibp')
  ) {
    return 'pwned';
  }
  if (msg.includes('already been registered') || msg.includes('already registered') || msg.includes('email_already_exists')) {
    return 'email_exists';
  }
  if (msg.includes('weak') || msg.includes('password should') || msg.includes('at least 8')) {
    return 'weak';
  }
  return null;
}

/** Cryptographically random password without look-alike characters. */
export function generateSecurePassword(length = 16): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*';
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(bytes[i] % chars.length);
  }
  return result;
}
