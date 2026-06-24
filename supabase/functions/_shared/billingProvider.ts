// Reads the global billing_provider setting from site_settings.
// Defaults to "stripe" on any error so Billit dispatch stays off by default.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

export type BillingProvider = "stripe" | "billit";

let cached: { value: BillingProvider; at: number } | null = null;
const TTL_MS = 30_000;

export async function getBillingProvider(): Promise<BillingProvider> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const { data } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "billing_provider")
      .maybeSingle();
    const provider =
      ((data?.value as { provider?: string } | null)?.provider === "billit")
        ? "billit"
        : "stripe";
    cached = { value: provider, at: Date.now() };
    return provider;
  } catch {
    return "stripe";
  }
}

export async function isBillitActive(): Promise<boolean> {
  return (await getBillingProvider()) === "billit";
}

export async function isStripeActive(): Promise<boolean> {
  return (await getBillingProvider()) === "stripe";
}
