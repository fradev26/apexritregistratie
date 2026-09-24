import { assert, assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseChironResponse } from "./chiron-payload.ts";
import { classifyChironFout, classifyChironHttp, CHIRON_ERROR_CODES } from "./chiron-error-codes.ts";
import {
  sendChironMessage, getChironAccessToken, ChironHttpError, _clearChironTokenCache,
  buildJwtAssertion, pkcs1ToPkcs8Der, importChironPrivateKey, CHIRON_JWT_LIFETIME_S,
} from "./chiron-oauth.ts";

const resp = (fouten: unknown[]) => JSON.stringify({ message: "De taxirit is verwerkt.", fouten, httpStatus: "OK" });
const fout = (code: string, type: string) => ({ uniekNummer: "1", code, type, message: "x" });

// ---- Officiële tabel ----
Deno.test("tabel bevat exact de officiële codes", () => {
  const codes = Object.keys(CHIRON_ERROR_CODES);
  assertEquals(codes.length, 53);
  assertEquals(CHIRON_ERROR_CODES.CH1101.message, "Bestuurderspas ontbreekt");
  assertEquals(CHIRON_ERROR_CODES.CH1107.type, "Volledigheid");
  assertEquals(CHIRON_ERROR_CODES.CH1301.type, "Update");
  for (const c of ["CH1201", "CH1203", "CH1206"]) assert(!(c in CHIRON_ERROR_CODES), c);
});

// ---- Matrix per fouttype ----
const matrix: Array<[string, string, string]> = [
  ["CH0101", "Technische vereisten", "rejected"],
  ["CH0106", "Technische vereisten", "rejected"],
  ["CH1202", "Syntax", "rejected"],
  ["CH1002", "Volgorde", "sequence_error"],
  ["CH1100", "Volledigheid", "needs_correction"],
  ["CH1113", "Volledigheid", "needs_correction"],
  ["CH1400", "Inhoudelijk", "needs_correction"],
  ["CH1408", "Inhoudelijk", "needs_correction"],
  ["CH1211", "Syntax", "sent_with_warnings"],
  ["CH1204", "Syntax", "sent_with_warnings"],
  ["CH1301", "Update", "sent"],
  ["CH1313", "Update", "sent"],
];
for (const [code, type, state] of matrix) {
  Deno.test(`matrix ${code} (${type}) → ${state}`, () => {
    const r = parseChironResponse(200, resp([fout(code, type)]));
    assertEquals(r.state, state);
    assertEquals(r.success, state === "sent" || state === "sent_with_warnings");
  });
}

Deno.test("geen fouten → sent", () => assertEquals(parseChironResponse(200, resp([])).state, "sent"));
Deno.test("zwaarste wint: Update + Syntax + Inhoudelijk → needs_correction", () => {
  const r = parseChironResponse(200, resp([fout("CH1301", "Update"), fout("CH1211", "Syntax"), fout("CH1400", "Inhoudelijk")]));
  assertEquals(r.state, "needs_correction");
  assertEquals(r.allCodes, ["CH1301", "CH1211", "CH1400"]);
});
Deno.test("type heeft voorrang op code", () => assertEquals(classifyChironFout({ code: "CH1301", type: "Inhoudelijk" }), "needs_correction"));
Deno.test("code als fallback zonder type", () => assertEquals(classifyChironFout({ code: "CH1002" }), "sequence"));
Deno.test("onbekend type + code → needs_correction, nooit stil", () => {
  const r = parseChironResponse(200, resp([fout("CH9999", "Structureel")]));
  assertEquals(r.state, "needs_correction");
  assert(r.errorMessage?.includes("CH9999"));
});

// ---- HTTP-matrix (§C) ----
const http: Array<[("token" | "ride"), number, string, string | null]> = [
  ["token", 401, "Invalid credentials", "config"],
  ["token", 400, "Authentication missing", "config"],
  ["token", 401, "Decoding JWT token failed", "config"],
  ["token", 400, "Token id (JTI) is already used", "transient"],
  ["token", 400, "Invalid path or operation", "bug"],
  ["ride", 400, "Access token invalid", "token_invalid"],
  ["ride", 400, "Invalid path or operation", "bug"],
  ["ride", 503, "", "transient"],
  ["ride", 429, "", "transient"],
  ["ride", 200, resp([]), null],
];
for (const [stage, status, body, kind] of http) {
  Deno.test(`http ${stage} ${status} "${body.slice(0, 25)}" → ${kind}`, () => assertEquals(classifyChironHttp(stage, status, body), kind));
}

// ---- Fetch-mock ----
function mockFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const orig = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = ((u: string, i: RequestInit) => { calls.push(String(u)); return Promise.resolve(handler(String(u), i)); }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
const creds = { client_id: "c", client_secret: "s", environment: "test" as const };
const tokenResp = (t: string) => new Response(JSON.stringify({ token_type: "Bearer", expires_in: "3599", access_token: t }));

Deno.test("T14: Access token invalid → cache leeg, nieuw token, tweede poging slaagt", async () => {
  _clearChironTokenCache();
  let n = 0;
  const m = mockFetch((url, init) => {
    if (url.endsWith("/oauth/token")) return tokenResp(`tok${++n}`);
    const auth = (init.headers as Record<string, string>).Authorization;
    return auth === "Bearer tok1" ? new Response("Access token invalid", { status: 400 }) : new Response(resp([]));
  });
  try {
    const r = await sendChironMessage(creds, "co", "{}");
    assertEquals(r.httpStatus, 200);
    assert(r.tokenRefreshed);
    assertEquals(m.calls.filter((c) => c.endsWith("/oauth/token")).length, 2);
  } finally { m.restore(); }
});

Deno.test("twee keer Access token invalid → config, geen lus", async () => {
  _clearChironTokenCache();
  const m = mockFetch((url) => url.endsWith("/oauth/token") ? tokenResp("t") : new Response("Access token invalid", { status: 400 }));
  try {
    const e = await assertRejects(() => sendChironMessage(creds, "co2", "{}"), ChironHttpError);
    assertEquals((e as ChironHttpError).kind, "config");
    assertEquals(m.calls.length, 4);
  } finally { m.restore(); }
});

Deno.test("T15: verkeerde client_id → config, één oproep", async () => {
  _clearChironTokenCache();
  const m = mockFetch(() => new Response("Invalid credentials", { status: 401 }));
  try {
    const e = await assertRejects(() => getChironAccessToken(creds, "co3"), ChironHttpError);
    assertEquals((e as ChironHttpError).kind, "config");
    assertEquals(m.calls.length, 1);
  } finally { m.restore(); }
});

Deno.test("netwerkfout / time-out → transient", async () => {
  _clearChironTokenCache();
  const m = mockFetch(() => { throw new DOMException("timed out", "TimeoutError"); });
  try {
    const e = await assertRejects(() => getChironAccessToken(creds, "co4"), ChironHttpError);
    assertEquals((e as ChironHttpError).kind, "transient");
  } finally { m.restore(); }
});

// ---- Sleutels ----
async function genKey() {
  const kp = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  return new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
}
const toPem = (der: Uint8Array, label: string) =>
  `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...der)).match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----`;

Deno.test("PKCS#8 en PKCS#1 private keys worden aanvaard", async () => {
  const pkcs8 = await genKey();
  await importChironPrivateKey(toPem(pkcs8, "PRIVATE KEY"));
  // PKCS#1 = de OCTET STRING-inhoud van PKCS#8 (vaste 26-byte header bij 2048 bit)
  const pkcs1 = pkcs8.slice(26);
  assertEquals(pkcs1ToPkcs8Der(pkcs1), pkcs8);
  await importChironPrivateKey(toPem(pkcs1, "RSA PRIVATE KEY"));
});

Deno.test("JWT exp = iat + 300", async () => {
  const pem = toPem(await genKey(), "PRIVATE KEY");
  const jwt = await buildJwtAssertion("cid", "https://mow-acc.api.vlaanderen.be/oauth/token", "kid1", pem, 1000);
  const p = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  assertEquals(p.exp - p.iat, CHIRON_JWT_LIFETIME_S);
  assertEquals(p.exp, 1300);
  assertEquals(p.sub, "cid"); assertEquals(p.iss, "cid");
});
