import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseChironResponse } from "./chiron-payload.ts";

Deno.test("parseChironResponse — pure success", () => {
  const body = JSON.stringify({ message: "OK", fouten: [] });
  const r = parseChironResponse(200, body);
  assert(r.success);
  assertEquals(r.hardErrors.length, 0);
  assertEquals(r.notices.length, 0);
  assertEquals(r.hasPermanentError, false);
});

Deno.test("parseChironResponse — Update-notices only ⇒ success", () => {
  const body = JSON.stringify({
    message: "De taxirit is verwerkt.",
    fouten: [
      { code: "CH1304", type: "Update", message: "Aankomsttijdstip bijgewerkt" },
      { code: "CH1307", type: "Update", message: "Lengtegraad bijgewerkt" },
    ],
  });
  const r = parseChironResponse(200, body);
  assert(r.success, "notices mogen NOOIT als failure worden geclassificeerd");
  assertEquals(r.notices.length, 2);
  assertEquals(r.hardErrors.length, 0);
  assertEquals(r.errorMessage, null);
});

Deno.test("parseChironResponse — Inhoudelijk fout ⇒ permanent", () => {
  const body = JSON.stringify({
    fouten: [
      { code: "CH1403", type: "Inhoudelijk", message: "Vertrektijdstip >5 dagen oud" },
      { code: "CH1304", type: "Update", message: "Aankomst bijgewerkt" },
    ],
  });
  const r = parseChironResponse(200, body);
  assert(!r.success);
  assert(r.hasPermanentError);
  assertEquals(r.hardErrors.length, 1);
  assertEquals(r.notices.length, 1);
  assertEquals(r.errorCodes, ["CH1403"]);
});

Deno.test("parseChironResponse — HTTP 500 ⇒ transient failure", () => {
  const r = parseChironResponse(500, "Internal Server Error");
  assert(!r.success);
  assertEquals(r.hasPermanentError, false);
  assert(r.errorMessage?.startsWith("Chiron API HTTP 500"));
});
