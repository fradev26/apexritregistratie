import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildAankomstPayload, validateChironPayload } from "./chiron-payload.ts";
import { classifyStale } from "../auto-close-stale-rides/classify.ts";

const base = {
  ritnummer: "R1", kboNummer: "0123456789", bedrijfsnaam: "Taxi", nummerplaat: "1ABC123",
  bestuurderspasnummer: "P123", vertrektijdstip: "2026-06-10T10:00:00Z", vertrekLat: 51.2, vertrekLng: 4.4,
  aankomsttijdstip: "2026-06-10T10:30:00Z", aankomstLat: 51.21, aankomstLng: 4.41, afstandKm: 5,
  kostprijsEur: 0, contractnummer: "C1", contractant: "Ziekenhuis", broncreatiedatum: "2026-06-10T10:30:00Z",
};
const now = new Date("2026-06-10T11:00:00Z");
const msgs = (ctx: Record<string, unknown>) =>
  validateChironPayload(buildAankomstPayload(base as any), { now, ...ctx } as any).errors.join("|");

// 4.3
Deno.test("4.3 prijs 0 met niet-bevestigd contract → geweigerd", () => {
  assert(msgs({ contractConfirmed: false }).includes("niet bevestigd"));
});
Deno.test("4.3 prijs 0 met bevestigd, geldig contract → geldig", () => {
  const v = validateChironPayload(buildAankomstPayload(base as any),
    { now, contractConfirmed: true, contractStart: "2026-01-01", contractEnd: "2026-06-10" });
  assertEquals(v.errors, []);
});
Deno.test("4.3 prijs 0, contract verlopen op vertrektijdstip → CH1407", () => {
  const v = validateChironPayload(buildAankomstPayload(base as any),
    { now, contractConfirmed: true, contractStart: "2026-01-01", contractEnd: "2026-06-09" });
  assert(v.issues.some((i) => i.code === "CH1407"));
});
Deno.test("4.3 prijs 0, contract nog niet gestart → CH1401", () => {
  const v = validateChironPayload(buildAankomstPayload(base as any),
    { now, contractConfirmed: true, contractStart: "2026-06-11", contractEnd: "2026-12-31" });
  assert(v.issues.some((i) => i.code === "CH1401"));
});
Deno.test("4.3 prijs 0, bevestigd zonder periode → geweigerd", () => {
  assert(msgs({ contractConfirmed: true }).includes("contractperiode ontbreekt"));
});
Deno.test("4.3 prijs > 0 vereist geen bevestiging", () => {
  const v = validateChironPayload(buildAankomstPayload({ ...base, kostprijsEur: 20, contractnummer: null, contractant: null } as any), { now });
  assertEquals(v.errors, []);
});

// 4.1
const H = 3600_000;
const t = Date.parse("2026-06-10T12:00:00Z");
Deno.test("4.1 auto-close: timeout na 24u", () => {
  assertEquals(classifyStale({ start_time: new Date(t - 25 * H).toISOString(), last_gps_at: new Date(t - 60_000).toISOString() }, t), "auto_completed_timeout");
});
Deno.test("4.1 auto-close: abandoned na 2u zonder GPS", () => {
  assertEquals(classifyStale({ start_time: new Date(t - 3 * H).toISOString(), last_gps_at: new Date(t - 2.5 * H).toISOString() }, t), "auto_completed_abandoned");
});
Deno.test("4.1 auto-close: actieve rit blijft open", () => {
  assertEquals(classifyStale({ start_time: new Date(t - 3 * H).toISOString(), last_gps_at: new Date(t - 5 * 60_000).toISOString() }, t), null);
  assertEquals(classifyStale({ start_time: new Date(t - 10 * 60_000).toISOString(), last_gps_at: null }, t), null);
});
Deno.test("4.1 auto-close-bron verzint geen prijs of 0,0 en roept Chiron niet rechtstreeks aan", async () => {
  const src = await Deno.readTextFile(new URL("../auto-close-stale-rides/index.ts", import.meta.url));
  assert(src.includes("auto_complete_ride"));
  assert(!src.includes("postToChiron") && !src.includes("sendChironMessage"));
  assert(!/\?\?\s*0\b/.test(src), "geen terugval op 0");
});
