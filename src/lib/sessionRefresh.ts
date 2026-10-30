/**
 * Session helpers for returning from the background: the access token may have
 * expired while timers were frozen, which shows up as 401 on REST queries.
 */
import { supabase } from "@/integrations/supabase/client";

const SKEW_MS = 60_000;

/** Make sure the session is valid before querying; refreshes when (nearly) expired. */
export async function ensureFreshSession(): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const exp = data.session?.expires_at ? data.session.expires_at * 1000 : 0;
    if (data.session && exp - Date.now() < SKEW_MS) await supabase.auth.refreshSession();
  } catch { /* offline: the query will fail and be retried later */ }
}

/** True when a PostgREST response indicates an expired/invalid JWT. */
export function isAuthError(res: { status?: number; error?: { code?: string; message?: string } | null }): boolean {
  if (res.status === 401) return true;
  const e = res.error;
  return !!e && (e.code === "PGRST301" || e.code === "PGRST303" || /jwt expired/i.test(e.message ?? ""));
}

/** Run a query; on a 401 refresh the session once and retry. */
export async function withAuthRetry<T extends { status?: number; error?: { code?: string; message?: string } | null }>(
  run: () => PromiseLike<T>,
): Promise<T> {
  const first = await run();
  if (!isAuthError(first)) return first;
  try { await supabase.auth.refreshSession(); } catch { return first; }
  return run();
}
