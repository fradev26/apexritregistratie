import { assert, assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideCompanyAccess } from "./auth.ts";
import { safeDecrypt, CredentialDecryptError, encrypt } from "./crypto.ts";

const C1 = "11111111-1111-1111-1111-111111111111";
const C2 = "22222222-2222-2222-2222-222222222222";

Deno.test("access — manager van eigen bedrijf toegelaten", () => {
  assert(decideCompanyAccess([{ role: "company_manager", company_id: C1 }], C1).allowed);
});

Deno.test("access — manager van ander bedrijf geweigerd (403)", () => {
  assertEquals(decideCompanyAccess([{ role: "company_manager", company_id: C2 }], C1).allowed, false);
});

Deno.test("access — chauffeur zonder managerrol geweigerd", () => {
  assertEquals(decideCompanyAccess([{ role: "driver", company_id: C1 }], C1).allowed, false);
});

Deno.test("access — platform_admin altijd toegelaten", () => {
  const d = decideCompanyAccess([{ role: "platform_admin", company_id: null }], C1);
  assert(d.allowed && d.isAdmin);
});

function randomKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b));
}

Deno.test("safeDecrypt — ontsleutelt correct", async () => {
  const k = randomKey();
  const ct = await encrypt("geheim", k);
  assertEquals(await safeDecrypt(ct, k), "geheim");
});

Deno.test("safeDecrypt — verkeerde sleutel gooit, geeft nooit ciphertext terug", async () => {
  const ct = await encrypt("geheim", randomKey());
  await assertRejects(() => safeDecrypt(ct, randomKey()), CredentialDecryptError);
});

Deno.test("safeDecrypt — ontbrekende sleutel bij versleutelde waarde gooit", async () => {
  const ct = await encrypt("geheim", randomKey());
  await assertRejects(() => safeDecrypt(ct, ""), CredentialDecryptError);
});
