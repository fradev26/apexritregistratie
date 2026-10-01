import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildAankomstPayload,
  buildVertrekPayload,
  serializeChironPayload,
  validateChironPayload,
  type ChironAankomstInput,
  type ChironPayload,
} from "./chiron-payload.ts";

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
const NOW = new Date("2026-09-24T10:00:00Z");
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

function aankomstInput(over: Partial<ChironAankomstInput> = {}): ChironAankomstInput {
  return {
    ritnummer: "RIT-1",
    kboNummer: "1231234567",
    bedrijfsnaam: "Taxi ABC",
    nummerplaat: "1ABC123",
    bestuurderspasnummer: "1234567890",
    vertrektijdstip: minutesAgo(30),
    vertrekLat: 51.05434,
    vertrekLng: 3.71743,
    aankomsttijdstip: minutesAgo(5),
    aankomstLat: 50.99981,
    aankomstLng: 3.71062,
    afstandKm: 21.13,
    kostprijsEur: 25,
    ...over,
  };
}

function codes(p: ChironPayload, ctx = {}): string[] {
  return validateChironPayload(p, { now: NOW, ...ctx }).issues.map((i) => i.code ?? "LOCAL");
}

function mutate(p: ChironPayload, fn: (rit: any, p: any) => void): ChironPayload {
  const c = JSON.parse(JSON.stringify(p));
  fn(c.rit, c);
  return c;
}

const valid = () => buildAankomstPayload(aankomstInput());

// ------------------------------------------------------------------
// §B — snapshots van de officiële structuur
// ------------------------------------------------------------------
Deno.test("§B snapshot — aankomst met contract (exact voorbeeld handleiding)", () => {
  const p = buildAankomstPayload({
    ritnummer: "123",
    kboNummer: "1231234567",
    bedrijfsnaam: "Taxi ABC",
    contractnummer: "123ABC",
    contractant: "Ziekenhuis ABC",
    nummerplaat: "1ABC123",
    bestuurderspasnummer: "1234567890",
    vertrektijdstip: "2020-05-03T12:00:00Z",
    vertrekLng: 3.71743,
    vertrekLat: 51.05434,
    aankomsttijdstip: "2020-05-03T12:19:00Z",
    aankomstLng: 3.71062,
    aankomstLat: 50.99981,
    afstandKm: 21.13,
    kostprijsEur: 0,
    broncreatiedatum: "2020-05-03T12:18:00Z",
  });
  const expected =
    '{"status":"aankomst","ritnummer":"123","rit":{"taxibedrijf":{"aanbieder":{"registratie":"1231234567","naam":"Taxi ABC"},' +
    '"contract":{"contractnummer":"123ABC","contractant":"Ziekenhuis ABC"}},"voertuig":{"nummerplaat":"1ABC123"},' +
    '"uitvoerder":{"bestuurderspasnummer":"1234567890"},"vertrektijdstip":"2020-05-03T12:00:00Z",' +
    '"vertrekpunt":{"lengtegraad":3.71743,"breedtegraad":51.05434},"aankomsttijdstip":"2020-05-03T12:19:00Z",' +
    '"aankomstpunt":{"lengtegraad":3.71062,"breedtegraad":50.99981},"afstand":{"waarde":21.130},' +
    '"kostprijs":{"waarde":0.00}},"broncreatiedatum":"2020-05-03T12:18:00Z"}';
  assertEquals(serializeChironPayload(p), expected);
  assertEquals(codes(p, { now: new Date("2020-05-03T12:20:00Z"), contractConfirmed: true, contractStart: "2020-01-01", contractEnd: "2020-12-31" } as any), []);
});

Deno.test("§B snapshot — subregistratie onder aanbieder, geen contract, wel prijs", () => {
  const p = buildVertrekPayload({
    ...aankomstInput(),
    subregistratie: "7654321321",
    kostprijsEur: 30,
  });
  const tb = (p.rit as any).taxibedrijf;
  assertEquals(tb, { aanbieder: { registratie: "1231234567", naam: "Taxi ABC", subregistratie: "7654321321" } });
  assertEquals((p.rit as any).contract, undefined);
  assertEquals((p.rit as any).subregistratie, undefined);
  assert(serializeChironPayload(p).includes('"kostprijs":{"waarde":30.00}'));
  assertEquals(codes(p), []);
});

Deno.test("vertrek — kostprijs mee wanneer vooraf gekend, anders weggelaten", () => {
  assertEquals((buildVertrekPayload({ ...aankomstInput(), kostprijsEur: 18.5 }).rit as any).kostprijs, { waarde: 18.5 });
  assertEquals((buildVertrekPayload({ ...aankomstInput(), kostprijsEur: null }).rit as any).kostprijs, undefined);
});

Deno.test("contract + subregistratie samen → builder weigert", () => {
  assertThrows(() => buildVertrekPayload({ ...aankomstInput(), contractnummer: "C1", contractant: "X", subregistratie: "7654321321" }));
});

// ------------------------------------------------------------------
// Serializer (T6) — voorkomt Syntax CH1204/1205/1207/1208/1209/1210
// ------------------------------------------------------------------
Deno.test("serializer — coördinaten altijd exact 5 decimalen, ook met nullen achteraan", () => {
  const p = buildAankomstPayload(aankomstInput({ vertrekLat: 50.8503, vertrekLng: 4.3, aankomstLat: 51, aankomstLng: 3.123456789 }));
  const s = serializeChironPayload(p);
  assert(s.includes('"breedtegraad":50.85030'));
  assert(s.includes('"lengtegraad":4.30000'));
  assert(s.includes('"breedtegraad":51.00000'));
  assert(s.includes('"lengtegraad":3.12346'));
  for (const m of s.matchAll(/"(lengtegraad|breedtegraad)":(-?[\d.]+)/g)) {
    assert(/^-?\d+\.\d{5}$/.test(m[2]), `coördinaat ${m[2]} heeft geen 5 decimalen`);
  }
});

Deno.test("serializer — afstand 3 decimalen, kostprijs 2 decimalen, als getallen", () => {
  const s = serializeChironPayload(buildAankomstPayload(aankomstInput({ afstandKm: 7, kostprijsEur: 12.5 })));
  assert(s.includes('"afstand":{"waarde":7.000}'));
  assert(s.includes('"kostprijs":{"waarde":12.50}'));
  const back = JSON.parse(s);
  assertEquals(typeof back.rit.afstand.waarde, "number");
  assertEquals(typeof back.rit.vertrekpunt.lengtegraad, "number");
});

Deno.test("serializer — afronding op meer dan 5/3/2 decimalen", () => {
  const s = serializeChironPayload(buildAankomstPayload(aankomstInput({ afstandKm: 1.23456, kostprijsEur: 9.999 })));
  assert(s.includes('"afstand":{"waarde":1.235}'));
  assert(s.includes('"kostprijs":{"waarde":10.00}'));
});

// ------------------------------------------------------------------
// Technische vereisten (CH0101–CH0106)
// ------------------------------------------------------------------
Deno.test("Technische vereisten CH0101 — KBO ontbreekt of ongeldig", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ kboNummer: "" }))).includes("CH0101"));
  assert(codes(buildAankomstPayload(aankomstInput({ kboNummer: "12345" }))).includes("CH0101"));
});
Deno.test("Technische vereisten CH0102 — ritnummer ontbreekt", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ ritnummer: "" }))).includes("CH0102"));
});
Deno.test("Technische vereisten CH0103 — status ontbreekt", () => {
  assert(codes(mutate(valid(), (_r, p) => delete p.status)).includes("CH0103"));
});

// ------------------------------------------------------------------
// Syntax (CH1202, CH1211, CH1212)
// ------------------------------------------------------------------
Deno.test("Syntax CH1202 (T4) — ongeldige status lokaal geweigerd", () => {
  assert(codes(mutate(valid(), (_r, p) => (p.status = "gestart"))).includes("CH1202"));
});
Deno.test("Syntax CH1211 (T5) — nummerplaat 6 tekens geweigerd", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ nummerplaat: "1ABC12" }))).includes("CH1211"));
});
Deno.test("Syntax CH1212 (T5) — streepjes worden genormaliseerd, geen fout", () => {
  const p = buildAankomstPayload(aankomstInput({ nummerplaat: "1-abc-123" }));
  assertEquals((p.rit as any).voertuig.nummerplaat, "1ABC123");
  assertEquals(codes(p), []);
  assert(codes(mutate(p, (r) => (r.voertuig.nummerplaat = "1ABC-123"))).includes("CH1212"));
});
Deno.test("Syntax — bestuurderspasnummer met speciale tekens geweigerd", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ bestuurderspasnummer: "12-34" }))).includes("LOCAL"));
});

// ------------------------------------------------------------------
// Volledigheid (CH1100–CH1113)
// ------------------------------------------------------------------
const volledigheid: Array<[string, (r: any, p: any) => void]> = [
  ["CH1100", (r) => (r.voertuig.nummerplaat = "")],
  ["CH1101", (r) => delete r.uitvoerder.bestuurderspasnummer],
  ["CH1102", (r) => delete r.vertrektijdstip],
  ["CH1103", (r) => delete r.vertrekpunt.lengtegraad],
  ["CH1104", (r) => delete r.vertrekpunt.breedtegraad],
  ["CH1105", (r) => delete r.aankomsttijdstip],
  ["CH1106", (r) => delete r.aankomstpunt.lengtegraad],
  ["CH1107", (r) => delete r.aankomstpunt.breedtegraad],
  ["CH1108", (r) => delete r.afstand],
  ["CH1109", (r) => delete r.kostprijs],
  ["CH1110", (r) => (r.taxibedrijf.aanbieder.naam = "")],
  ["CH1111", (_r, p) => delete p.broncreatiedatum],
];
for (const [code, fn] of volledigheid) {
  Deno.test(`Volledigheid ${code} — lokaal gedetecteerd`, () => {
    assert(codes(mutate(valid(), fn)).includes(code), `${code} niet gedetecteerd`);
  });
}
Deno.test("Volledigheid CH1112/CH1113 — kostprijs 0 zonder contract (ook bij vertrek)", () => {
  const a = codes(buildAankomstPayload(aankomstInput({ kostprijsEur: 0 })));
  assert(a.includes("CH1112") && a.includes("CH1113"));
  const v = codes(buildVertrekPayload({ ...aankomstInput(), kostprijsEur: 0 }));
  assert(v.includes("CH1112") && v.includes("CH1113"));
  assert(codes(buildAankomstPayload(aankomstInput({ kostprijsEur: 0, contractnummer: "C1" }))).includes("CH1113"));
});
Deno.test("Volledigheid (T3) — vertrek zonder nummerplaat lokaal geweigerd", () => {
  const v = buildVertrekPayload({ ...aankomstInput(), nummerplaat: "" });
  assertEquals(validateChironPayload(v, { now: NOW }).valid, false);
});
Deno.test("Subregistratie zonder prijs bij vertrek geweigerd", () => {
  assert(codes(buildVertrekPayload({ ...aankomstInput(), subregistratie: "7654321321", kostprijsEur: null })).includes("CH1109"));
});

// ------------------------------------------------------------------
// Inhoudelijk (CH1400–CH1408) — voor zover lokaal controleerbaar
// ------------------------------------------------------------------
Deno.test("Inhoudelijk CH1401 — vertrek vóór startdatum contract", () => {
  const p = buildAankomstPayload(aankomstInput({ kostprijsEur: 0, contractnummer: "C1", contractant: "X" }));
  assert(codes(p, { contractStart: minutesAgo(10) }).includes("CH1401"));
  assertEquals(codes(p, { contractStart: daysAgo(30), contractEnd: new Date(Date.now() + 86400000), contractConfirmed: true } as any), []);
});
Deno.test("Inhoudelijk CH1407 — vertrek na einddatum contract", () => {
  const p = buildAankomstPayload(aankomstInput({ kostprijsEur: 0, contractnummer: "C1", contractant: "X" }));
  assert(codes(p, { contractEnd: daysAgo(1) }).includes("CH1407"));
});
Deno.test("Inhoudelijk CH1403 (T11) — vertrek > 5 dagen oud", () => {
  assert(codes(buildVertrekPayload({ ...aankomstInput(), vertrektijdstip: daysAgo(6) })).includes("CH1403"));
});
Deno.test("Inhoudelijk CH1404 — aankomst > 5 dagen oud", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ vertrektijdstip: daysAgo(7), aankomsttijdstip: daysAgo(6) }))).includes("CH1404"));
});
Deno.test("Inhoudelijk CH1405 — vertrek na aankomst", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ vertrektijdstip: minutesAgo(5), aankomsttijdstip: minutesAgo(30) }))).includes("CH1405"));
});
Deno.test("Inhoudelijk CH1408 — coördinaten buiten Europa", () => {
  assert(codes(buildAankomstPayload(aankomstInput({ aankomstLat: 40.7128, aankomstLng: -74.006 }))).includes("CH1408"));
});
Deno.test("Coördinaten 0,0 (T16) lokaal geweigerd", () => {
  const c = validateChironPayload(buildAankomstPayload(aankomstInput({ aankomstLat: 0, aankomstLng: 0 })), { now: NOW });
  assert(!c.valid && c.issues.some((i) => i.message.includes("0,0")));
});
Deno.test("Bereik — lengtegraad > 180 geweigerd", () => {
  assertEquals(validateChironPayload(mutate(valid(), (r) => (r.vertrekpunt.lengtegraad = 200)), { now: NOW }).valid, false);
});
Deno.test("Tijdstip in de toekomst geweigerd; 1 min klokverschil toegestaan", () => {
  const future = new Date(NOW.getTime() + 10 * 60_000).toISOString();
  assertEquals(validateChironPayload(buildVertrekPayload({ ...aankomstInput(), vertrektijdstip: future }), { now: NOW }).valid, false);
  const skew = new Date(NOW.getTime() + 60_000).toISOString();
  assertEquals(codes(buildVertrekPayload({ ...aankomstInput(), vertrektijdstip: skew })), []);
});

// ------------------------------------------------------------------
// Update-preventie (CH1300 / CH1303) — broncreatiedatum en vertrektijdstip stabiel
// ------------------------------------------------------------------
Deno.test("broncreatiedatum = gebeurtenistijdstip, identiek bij nieuwe poging", () => {
  const input = aankomstInput();
  const a = buildAankomstPayload(input);
  const b = buildAankomstPayload(input);
  assertEquals(a.broncreatiedatum, (a.rit as any).aankomsttijdstip);
  assertEquals(serializeChironPayload(a), serializeChironPayload(b));
  const v = buildVertrekPayload(input);
  assertEquals(v.broncreatiedatum, (v.rit as any).vertrektijdstip);
  assertEquals((v.rit as any).vertrektijdstip, (a.rit as any).vertrektijdstip);
});

Deno.test("legacy plaatsing rit.contract / rit.subregistratie wordt geweigerd", () => {
  assert(codes(mutate(valid(), (r) => (r.contract = { contractnummer: "x", contractant: "y" }))).includes("LOCAL"));
});
