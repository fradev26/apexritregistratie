// billit-webhook — receives Order/Message events from Billit and syncs status
// onto stripe_invoices / manual_invoices. Public endpoint, HMAC-SHA256 verified.
//
// Signature header: `Billit-Signature: t=<unix>,s=<hex>`
// Payload to hash : `${t}.${rawBody}`  (HMAC-SHA256, key = BILLIT_WEBHOOK_SECRET)
// Docs: https://docs.billit.be/docs/verify-signature

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, billit-signature",
};

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function parseSignatureHeader(header: string | null): { t: string; s: string } | null {
  if (!header) return null;
  const parts = header.split(",").map((p) => p.trim());
  let t: string | null = null;
  let s: string | null = null;
  for (const part of parts) {
    const [k, ...rest] = part.split("=");
    const v = rest.join("=");
    if (k === "t") t = v;
    else if (k === "s") s = v.toLowerCase();
  }
  if (!t || !s) return null;
  return { t, s };
}

function hexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface BillitEvent {
  EntityType?: string;        // "Order" | "Message"
  UpdateType?: string;        // "I" | "U" | "D"
  OrderID?: number | string;
  MessageID?: number | string;
  OrderNumber?: string;
  OrderStatus?: string;
  TransportType?: string;
  TransportStatus?: string;
  PeppolStatus?: string;
  Status?: string;
  [k: string]: unknown;
}

function normalizeOrderId(payload: BillitEvent): string | null {
  const v = payload.OrderID;
  if (v === undefined || v === null) return null;
  return String(v);
}

function extractOrderStatus(payload: BillitEvent): string | null {
  return (payload.OrderStatus ?? payload.Status ?? null) as string | null;
}

function extractPeppolStatus(payload: BillitEvent): string | null {
  return (payload.PeppolStatus ?? payload.TransportStatus ?? null) as string | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  const billitEnabled = (Deno.env.get("BILLIT_DISPATCH_ENABLED") || "false").toLowerCase() === "true";
  if (!billitEnabled) {
    console.log("[BILLIT-WEBHOOK] skipped_flag_off");
    return jsonResponse({ skipped: "billit_disabled" }, 200);
  }


  const secret = Deno.env.get("BILLIT_WEBHOOK_SECRET");
  if (!secret) {
    console.error("BILLIT_WEBHOOK_SECRET not configured");
    return jsonResponse({ error: "not_configured" }, 500);
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get("Billit-Signature") ?? req.headers.get("billit-signature");
  const parsed = parseSignatureHeader(sigHeader);
  if (!parsed) return jsonResponse({ error: "missing_signature" }, 400);

  const tsNum = Number(parsed.t);
  if (!Number.isFinite(tsNum)) return jsonResponse({ error: "invalid_timestamp" }, 400);
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > SIGNATURE_TOLERANCE_SECONDS) {
    return jsonResponse({ error: "stale_signature" }, 400);
  }

  const expected = await hmacSha256Hex(secret, `${parsed.t}.${rawBody}`);
  if (!hexEqual(expected, parsed.s)) return jsonResponse({ error: "invalid_signature" }, 401);

  let event: BillitEvent;
  try { event = JSON.parse(rawBody) as BillitEvent; }
  catch { return jsonResponse({ error: "invalid_json" }, 400); }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const entity = (event.EntityType ?? "").toLowerCase();
  const orderId = normalizeOrderId(event);

  // Always log the webhook for audit
  await admin.from("billit_api_calls").insert({
    endpoint: `webhook:${entity || "unknown"}`,
    request_payload: event as unknown as Record<string, unknown>,
    response_status: 200,
    success: true,
  });

  if (!orderId) {
    // No order reference — nothing to update, but ack so Billit does not retry.
    return jsonResponse({ ok: true, ignored: "no_order_id" });
  }

  const updates: { table: "stripe_invoices" | "manual_invoices"; matched: number }[] = [];

  for (const table of ["stripe_invoices", "manual_invoices"] as const) {
    const patch: Record<string, unknown> = {};
    if (entity === "order") {
      const status = extractOrderStatus(event);
      if (status) patch.billit_status = status.toLowerCase();
    } else if (entity === "message") {
      const pStatus = extractPeppolStatus(event);
      if (pStatus) patch.peppol_status = pStatus.toLowerCase();
    }
    if (Object.keys(patch).length === 0) continue;

    const { data, error } = await admin
      .from(table)
      .update(patch)
      .eq("billit_order_id", orderId)
      .select("id");

    if (error) {
      console.error(`billit-webhook ${table} update failed`, error.message);
      continue;
    }
    updates.push({ table, matched: data?.length ?? 0 });
  }

  return jsonResponse({ ok: true, entity, order_id: orderId, updates });
});
