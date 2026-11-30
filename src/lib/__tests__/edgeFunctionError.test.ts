import { describe, expect, it } from 'vitest';
import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { readEdgeFunctionError, registrationErrorText } from '../edgeFunctionError';

const t = (k: string) => k;
const http = (status: number, body: string, type = 'application/json') =>
  new FunctionsHttpError(new Response(body, { status, headers: { 'Content-Type': type } }));
const KBO = 'Dit KBO-nummer is al geregistreerd. Neem contact op met ons supportteam als dit uw bedrijf is.';

describe('readEdgeFunctionError', () => {
  it('reads message, code and status from a 409 body', async () => {
    const info = await readEdgeFunctionError(http(409, JSON.stringify({ error: KBO, code: 'kbo_already_registered' })));
    expect(info).toEqual({ message: KBO, code: 'kbo_already_registered', status: 409 });
    expect(registrationErrorText(info, t)).toBe(KBO);
  });
  it('falls back to the generic message for a non-JSON body', async () => {
    const info = await readEdgeFunctionError(http(500, 'oops', 'text/plain'));
    expect(info).toEqual({ status: 500 });
    expect(registrationErrorText(info, t)).toBe('errors.generic');
  });
  it('returns nothing for network and relay errors', async () => {
    expect(await readEdgeFunctionError(new FunctionsFetchError(new Error('net')))).toEqual({});
    expect(await readEdgeFunctionError(new FunctionsRelayError({}))).toEqual({});
    expect(registrationErrorText({}, t)).toBe('errors.generic');
  });
  it('translates technical codes instead of showing them', async () => {
    expect(registrationErrorText(await readEdgeFunctionError(http(503, '{"error":"plan_unavailable"}')), t)).toBe('errors.registration.planUnavailable');
    expect(registrationErrorText(await readEdgeFunctionError(http(500, '{"error":"registration_failed"}')), t)).toBe('errors.generic');
  });
  it('shows the rate-limit text from a 429', async () => {
    const msg = 'Te veel registraties op korte tijd. Probeer het later opnieuw.';
    expect(registrationErrorText(await readEdgeFunctionError(http(429, JSON.stringify({ error: msg }))), t)).toBe(msg);
  });
});
