import { describe, it, expect, vi } from "vitest";

const { refreshSession } = vi.hoisted(() => ({ refreshSession: vi.fn(async () => ({})) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { refreshSession, getSession: vi.fn() } } }));

import { withAuthRetry } from "../sessionRefresh";

describe("withAuthRetry", () => {
  it("retries a ride query exactly once after a 401, with a session refresh", async () => {
    const run = vi.fn()
      .mockResolvedValueOnce({ status: 401, error: { message: "JWT expired" } })
      .mockResolvedValueOnce({ status: 200, error: null });
    const res = await withAuthRetry(run);
    expect(run).toHaveBeenCalledTimes(2);
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
  });
  it("does not retry on success", async () => {
    const run = vi.fn().mockResolvedValue({ status: 200, error: null });
    await withAuthRetry(run);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
