import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, any>();
const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a), functions: { invoke: vi.fn().mockResolvedValue({ data: { state: "sent", success: true } }) } },
}));
vi.mock("../offlineStorage", () => ({
  savePendingTrip: async (t: any) => { store.set(t.id, t); },
  getPendingTrips: async () => [...store.values()],
  deletePendingTrip: async (id: string) => { store.delete(id); },
}));

import { parseRpcError, syncPendingTrips, getFailedOfflineActions } from "../chironApi";

const startAction = { kind: "start" as const, rideId: "r1", ts: "2026-10-01T08:00:00Z", lat: 50.85, lng: 4.35 };

describe("A6 — weigerredenen bij start", () => {
  it.each([
    ["MISSING_VEHICLE", /voertuig/],
    ["MISSING_DRIVER_PASS", /bestuurderspasnummer/],
    ["INVALID_GPS", /GPS/],
    ["INVALID_TIME", /tijdstip/],
  ])("%s geeft een Nederlandstalige melding", (code, re) => {
    const r = parseRpcError(`${code}: technische tekst`);
    expect(r.code).toBe(code);
    expect(r.message).toMatch(re);
  });
});

describe("A3 — geen stille verliezen", () => {
  beforeEach(() => { store.clear(); rpc.mockReset(); });

  it("geweigerde offline actie blijft bewaard als failed en wordt gemeld", async () => {
    store.set("a1", { id: "a1", action: startAction, timestamp: startAction.ts, retryCount: 0 });
    rpc.mockImplementation(async (name: string) =>
      name === "start_ride"
        ? { data: null, error: { message: "INVALID_STATE: rit kan niet gestart worden vanuit cancelled" } }
        : { data: { ok: true }, error: null });
    const res = await syncPendingTrips();
    expect(res.failed).toBe(1);
    const failed = await getFailedOfflineActions();
    expect(failed).toHaveLength(1);
    expect(failed[0].errorCode).toBe("INVALID_STATE");
    expect(failed[0].reportedAt).toBeTruthy();
    expect(rpc).toHaveBeenCalledWith("report_offline_action_failure", expect.objectContaining({ _ride_id: "r1", _kind: "start", _error_code: "INVALID_STATE" }));
    // offline-vlag meegegeven
    expect(rpc).toHaveBeenCalledWith("start_ride", expect.objectContaining({ _offline: true }));
  });

  it("failed actie wordt niet opnieuw naar start_ride gestuurd", async () => {
    store.set("a1", { id: "a1", action: startAction, timestamp: startAction.ts, retryCount: 0, status: "failed", errorCode: "X", reportedAt: "x" });
    rpc.mockResolvedValue({ data: null, error: null });
    await syncPendingTrips();
    expect(rpc).not.toHaveBeenCalled();
    expect(store.size).toBe(1);
  });

  it("geslaagde actie wordt verwijderd", async () => {
    store.set("a1", { id: "a1", action: startAction, timestamp: startAction.ts, retryCount: 0 });
    rpc.mockResolvedValue({ data: { outbox_id: "o1" }, error: null });
    const res = await syncPendingTrips();
    expect(res.synced).toBe(1);
    expect(store.size).toBe(0);
  });
});
