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

interface CachedToken {
  token: string;
  expiresAt: number;
}
const tokenCache = new Map<string, CachedToken>();

export function chironTokenUrl(env: ChironEnvironment): string {
  return TOKEN_URLS[env];
}

async function fetchWithRetry(url: string, init: RequestInit, max = 2): Promise<Response> {
  for (let attempt = 0; attempt <= max; attempt++) {
    try {
      return await fetch(url, init);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const transient = /close_notify|connection (error|reset)|ECONNRESET/i.test(msg);
      if (transient && attempt < max) {
        await new Promise((r) => setTimeout(r, (attempt + 1) * 500));
        continue;
      }
      throw err;
    }
  }
  throw new Error('unreachable');
}

// ============= JWT (RS256) =============

function base64UrlEncode(bytes: Uint8Array | string): string {
  const buf = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  let str = '';
  for (let i = 0; i < buf.length; i++) str += String.fromCharCode(buf[i]);
  return btoa(str).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const buf = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
  return buf.buffer;
}

async function buildJwtAssertion(
  clientId: string,
  audience: string,
  kid: string,
  privateKeyPem: string,
): Promise<string> {
  const header = { kid, alg: 'RS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: clientId,
    iss: clientId,
    aud: audience,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + 1200, // max 20 min
  };

  const encHeader = base64UrlEncode(JSON.stringify(header));
  const encPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encHeader}.${encPayload}`;

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput),
  );

  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

// ============= MAIN =============

export async function getChironAccessToken(
  creds: ChironOAuthCredentials,
  cacheKey: string,
): Promise<string> {
  const method: ChironAuthMethod = creds.auth_method ?? 'client_credentials';
  const fullCacheKey = `${cacheKey}::${creds.environment}::${method}`;

  const cached = tokenCache.get(fullCacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.token;

  const tokenUrl = TOKEN_URLS[creds.environment];

  let headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  let body: string;

  if (method === 'jwt_assertion') {
    if (!creds.jwt_kid || !creds.jwt_private_key) {
      throw new Error('JWT auth-method vereist jwt_kid en jwt_private_key');
    }
    const jwt = await buildJwtAssertion(creds.client_id, tokenUrl, creds.jwt_kid, creds.jwt_private_key);
    body = `grant_type=client_credentials&client_assertion_type=${encodeURIComponent(
      'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    )}&client_assertion=${jwt}`;
  } else {
    if (!creds.client_secret) throw new Error('Client credentials auth vereist client_secret');
    headers['Authorization'] = `Basic ${btoa(`${creds.client_id}:${creds.client_secret}`)}`;
    body = 'grant_type=client_credentials';
  }

  const resp = await fetchWithRetry(tokenUrl, { method: 'POST', headers, body });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`OAuth failed (${resp.status}): ${txt.slice(0, 300)}`);
  }
  const data = await resp.json();
  const expiresIn = Number(data.expires_in ?? 3599);
  tokenCache.set(fullCacheKey, {
    token: data.access_token,
    expiresAt: Date.now() + (expiresIn - 60) * 1000,
  });
  return data.access_token;
}

export async function postToChiron(
  payload: unknown,
  accessToken: string,
  environment: ChironEnvironment,
): Promise<{ httpStatus: number; bodyText: string }> {
  const resp = await fetchWithRetry(CHIRON_API_URLS[environment], {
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
