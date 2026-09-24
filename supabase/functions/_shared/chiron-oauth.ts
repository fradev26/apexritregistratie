/**
 * Chiron OAuth module — ondersteunt Client Credentials EN JWT client assertion (RS256).
 * Token-cache per (cacheKey, environment, authMethod).
 */

export type ChironEnvironment = 'test' | 'production';
export type ChironAuthMethod = 'client_credentials' | 'jwt_assertion';

export interface ChironOAuthCredentials {
  client_id: string;
  client_secret?: string | null;
  environment: ChironEnvironment;
  auth_method?: ChironAuthMethod;
  jwt_kid?: string | null;
  jwt_private_key?: string | null;  // PEM (already decrypted)
}

const TOKEN_URLS: Record<ChironEnvironment, string> = {
  test: 'https://mow-acc.api.vlaanderen.be/oauth/token',
  production: 'https://mow.api.vlaanderen.be/oauth/token',
};

export const CHIRON_API_URLS: Record<ChironEnvironment, string> = {
  test: 'https://mow-acc.api.vlaanderen.be/chiron/taxirit',
  production: 'https://mow.api.vlaanderen.be/chiron/taxirit',
};

import { classifyChironHttp, CHIRON_HTTP_MESSAGES, type ChironHttpErrorKind } from './chiron-error-codes.ts';

export const CHIRON_FETCH_TIMEOUT_MS = 10_000;
export const CHIRON_JWT_LIFETIME_S = 300;

/** HTTP-/netwerkfout richting Chiron, met classificatie volgens REFERENTIE §C. */
export class ChironHttpError extends Error {
  constructor(
    public kind: ChironHttpErrorKind,
    public stage: 'token' | 'ride',
    public httpStatus: number | null,
    public detail: string,
  ) {
    super(`${CHIRON_HTTP_MESSAGES[kind]} (${stage}${httpStatus ? ` HTTP ${httpStatus}` : ''}: ${detail.slice(0, 200)})`);
    this.name = 'ChironHttpError';
  }
}

interface CachedToken {
  token: string;
  expiresAt: number;
}
const tokenCache = new Map<string, CachedToken>();

export function chironTokenUrl(env: ChironEnvironment): string {
  return TOKEN_URLS[env];
}

function fullKey(cacheKey: string, env: ChironEnvironment, method: ChironAuthMethod) {
  return `${cacheKey}::${env}::${method}`;
}

/** Wis het gecachte token (bv. na "Access token invalid"). */
export function invalidateChironToken(creds: ChironOAuthCredentials, cacheKey: string): void {
  tokenCache.delete(fullKey(cacheKey, creds.environment, creds.auth_method ?? 'client_credentials'));
}

/** Testhulp. */
export function _clearChironTokenCache(): void {
  tokenCache.clear();
}

/** fetch met harde time-out; netwerk- en time-outfouten → ChironHttpError('transient'). */
async function chironFetch(stage: 'token' | 'ride', url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(CHIRON_FETCH_TIMEOUT_MS) });
  } catch (err) {
    const msg = err instanceof Error ? `${err.name}: ${err.message}` : 'netwerkfout';
    throw new ChironHttpError('transient', stage, null, msg);
  }
}

// ============= Private keys (PKCS#8 + PKCS#1) =============

function base64UrlEncode(bytes: Uint8Array | string): string {
  const buf = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  let str = '';
  for (let i = 0; i < buf.length; i++) str += String.fromCharCode(buf[i]);
  return btoa(str).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function pemBody(pem: string): Uint8Array {
  const cleaned = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const buf = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
  return buf;
}

function derLength(n: number): number[] {
  if (n < 0x80) return [n];
  const bytes: number[] = [];
  while (n > 0) { bytes.unshift(n & 0xff); n >>= 8; }
  return [0x80 | bytes.length, ...bytes];
}

function derTlv(tag: number, content: Uint8Array): Uint8Array {
  const len = derLength(content.length);
  const out = new Uint8Array(1 + len.length + content.length);
  out[0] = tag;
  out.set(len, 1);
  out.set(content, 1 + len.length);
  return out;
}

/** Wikkel een PKCS#1 RSAPrivateKey (DER) in een PKCS#8 PrivateKeyInfo. */
export function pkcs1ToPkcs8Der(pkcs1: Uint8Array): Uint8Array {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  // SEQUENCE { OID 1.2.840.113549.1.1.1 (rsaEncryption), NULL }
  const algId = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  const octet = derTlv(0x04, pkcs1);
  const body = new Uint8Array(version.length + algId.length + octet.length);
  body.set(version, 0);
  body.set(algId, version.length);
  body.set(octet, version.length + algId.length);
  return derTlv(0x30, body);
}

/** PEM (PKCS#8 "PRIVATE KEY" of PKCS#1 "RSA PRIVATE KEY") → PKCS#8 DER. */
export function privateKeyPemToPkcs8(pem: string): Uint8Array {
  const der = pemBody(pem);
  return /BEGIN RSA PRIVATE KEY/.test(pem) ? pkcs1ToPkcs8Der(der) : der;
}

/** Normaliseer naar een PKCS#8 PEM-string (voor opslag). */
export function normalizePrivateKeyPem(pem: string): string {
  const der = privateKeyPemToPkcs8(pem.trim());
  let bin = '';
  for (let i = 0; i < der.length; i++) bin += String.fromCharCode(der[i]);
  const b64 = btoa(bin).match(/.{1,64}/g)!.join('\n');
  return `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;
}

export async function importChironPrivateKey(pem: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'pkcs8',
    (() => { const d = privateKeyPemToPkcs8(pem); return d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer; })(),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function buildJwtAssertion(
  clientId: string,
  audience: string,
  kid: string,
  privateKeyPem: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const header = { kid, alg: 'RS256', typ: 'JWT' };
  const payload = {
    sub: clientId,
    iss: clientId,
    aud: audience,
    jti: crypto.randomUUID(),
    iat: nowSeconds,
    exp: nowSeconds + CHIRON_JWT_LIFETIME_S,
  };

  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const key = await importChironPrivateKey(privateKeyPem);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

// ============= MAIN =============

export async function getChironAccessToken(
  creds: ChironOAuthCredentials,
  cacheKey: string,
): Promise<string> {
  const method: ChironAuthMethod = creds.auth_method ?? 'client_credentials';
  const key = fullKey(cacheKey, creds.environment, method);

  const cached = tokenCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.token;

  const tokenUrl = TOKEN_URLS[creds.environment];
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  let body: string;

  if (method === 'jwt_assertion') {
    if (!creds.jwt_kid || !creds.jwt_private_key) {
      throw new ChironHttpError('config', 'token', null, 'JWT-methode vereist kid en private key');
    }
    let jwt: string;
    try {
      jwt = await buildJwtAssertion(creds.client_id, tokenUrl, creds.jwt_kid, creds.jwt_private_key);
    } catch {
      throw new ChironHttpError('config', 'token', null, 'private key kan niet gelezen worden');
    }
    body = `grant_type=client_credentials&client_assertion_type=${encodeURIComponent(
      'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    )}&client_assertion=${jwt}`;
  } else {
    if (!creds.client_secret) throw new ChironHttpError('config', 'token', null, 'client_secret ontbreekt');
    headers['Authorization'] = `Basic ${btoa(`${creds.client_id}:${creds.client_secret}`)}`;
    body = 'grant_type=client_credentials';
  }

  const resp = await chironFetch('token', tokenUrl, { method: 'POST', headers, body });
  const txt = await resp.text();
  const kind = classifyChironHttp('token', resp.status, txt);
  if (kind) throw new ChironHttpError(kind, 'token', resp.status, txt);

  let data: any;
  try { data = JSON.parse(txt); } catch { throw new ChironHttpError('transient', 'token', resp.status, 'geen JSON'); }
  if (!data?.access_token) throw new ChironHttpError('transient', 'token', resp.status, 'geen access_token');
  const expiresIn = Number(data.expires_in ?? 3599);
  tokenCache.set(key, { token: data.access_token, expiresAt: Date.now() + (expiresIn - 60) * 1000 });
  return data.access_token;
}

export async function postToChiron(
  payload: unknown,
  accessToken: string,
  environment: ChironEnvironment,
): Promise<{ httpStatus: number; bodyText: string }> {
  const resp = await chironFetch('ride', CHIRON_API_URLS[environment], {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    // Een string is al door serializeChironPayload() gegaan (exacte decimalen).
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
  const bodyText = await resp.text();
  return { httpStatus: resp.status, bodyText };
}

/**
 * Token ophalen + bericht versturen. Bij rit-API 400 "Access token invalid":
 * cache wissen, één keer nieuw token halen en opnieuw proberen.
 * Gooit ChironHttpError bij config/transient/bug. Een 200-antwoord (ook met fouten[])
 * wordt teruggegeven voor parseChironResponse.
 */
export async function sendChironMessage(
  creds: ChironOAuthCredentials,
  cacheKey: string,
  serializedPayload: string,
): Promise<{ httpStatus: number; bodyText: string; tokenRefreshed: boolean }> {
  let tokenRefreshed = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getChironAccessToken(creds, cacheKey);
    const { httpStatus, bodyText } = await postToChiron(serializedPayload, token, creds.environment);
    const kind = classifyChironHttp('ride', httpStatus, bodyText);
    if (!kind) return { httpStatus, bodyText, tokenRefreshed };
    if (kind === 'token_invalid' && attempt === 0) {
      invalidateChironToken(creds, cacheKey);
      tokenRefreshed = true;
      continue;
    }
    // Tweede "Access token invalid" op rij → configuratieprobleem, geen lus.
    throw new ChironHttpError(kind === 'token_invalid' ? 'config' : kind, 'ride', httpStatus, bodyText);
  }
  throw new ChironHttpError('bug', 'ride', null, 'unreachable');
}
