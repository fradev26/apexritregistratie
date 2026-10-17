// Fase 6: voor een is_demo-bedrijf mag geen enkele fetch naar Chiron (of OAuth) gebeuren,
// noch via chiron-proxy ({id, limit:1}) noch via chiron-outbox-worker ({limit:50}).
// Beide functies gebruiken claimAndProcess; we testen exact die aanroepen.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { claimAndProcess } from "./chiron-outbox.ts";

function makeDb(isDemo: boolean) {
  const updates: Array<{ table: string; patch: Record<string, unknown> }> = [];
  const inserts: Array<{ table: string; row: Record<string, unknown> }> = [];
  const row = {
    id: "00000000-0000-0000-0000-000000000001", company_id: "c1", ride_id: "r1", ritnummer: "DEMO-1",
    message_type: "vertrek", environment: "production",
    payload: { tijdstip: new Date().toISOString(), lat: 51.05, lng: 3.72 },
    request_body: null, broncreatiedatum: new Date().toISOString(), state: "sending", attempts: 1, escalated_at: null,
  };
  const data: Record<string, unknown> = {
    companies: { is_demo: isDemo, name: "APEX Demo Taxi", kbo_number: "0000000097" },
    rides: { driver_id: "d1", vehicle_id: "v1", price_eur: 10, customer_id: null },
    vehicles: { nummerplaat: "1DEMO001" },
    drivers: { bestuurderspasnummer: "DEMOPAS001" },
    company_api_credentials: { client_id: "x", client_secret: "y", environment: "production", auth_method: "client_credentials" },
    chiron_outbox: null,
  };
  // deno-lint-ignore no-explicit-any
  const builder = (table: string): any => {
    const b: any = {
      select: () => b, eq: () => b, gte: () => b, order: () => b, limit: () => b,
      maybeSingle: async () => ({ data: data[table] ?? null, error: null }),
      update: (patch: Record<string, unknown>) => { updates.push({ table, patch }); return b; },
      insert: async (r: Record<string, unknown>) => { inserts.push({ table, row: r }); return { error: null }; },
      then: (res: (v: unknown) => unknown) => res({ data: null, error: null }),
    };
    return b;
  };
  const db = { from: builder, rpc: async () => ({ data: [row], error: null }) };
  return { db, updates, inserts };
}

async function withFetchSpy(fn: () => Promise<void>): Promise<string[]> {
  const calls: string[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = ((input: Request | URL | string) => {
    calls.push(String(input instanceof Request ? input.url : input));
    return Promise.resolve(new Response("{}", { status: 500 }));
  }) as typeof fetch;
  try { await fn(); } finally { globalThis.fetch = orig; }
  return calls;
}

for (const [label, opts] of [["chiron-proxy", { id: "00000000-0000-0000-0000-000000000001", limit: 1 }], ["chiron-outbox-worker", { limit: 50 }]] as const) {
  Deno.test(`${label}: demo company → no fetch, outbox marked sent (simulated)`, async () => {
    const { db, updates, inserts } = makeDb(true);
    let results: Awaited<ReturnType<typeof claimAndProcess>> = [];
    const calls = await withFetchSpy(async () => { results = await claimAndProcess(db, undefined, opts); });
    assertEquals(calls.length, 0);
    assertEquals(results[0].state, "sent");
    assert(updates.some((u) => u.table === "chiron_outbox" && u.patch.state === "sent"));
    const audit = inserts.find((i) => i.table === "chiron_api_calls");
    assertEquals((audit?.row.response_body as { simulated?: boolean })?.simulated, true);
  });
}

Deno.test("control: non-demo company does reach the network", async () => {
  const { db } = makeDb(false);
  const calls = await withFetchSpy(async () => { await claimAndProcess(db, undefined, { limit: 1 }); });
  assert(calls.length > 0);
});
