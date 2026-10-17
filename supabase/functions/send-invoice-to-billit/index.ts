// send-invoice-to-billit
// Triggered (server-side) after stripe-webhook upserts an invoice.
// 1. Validates billing completeness via assert_billing_complete RPC.
// 2. Resolves Peppol identifier (priority: billing override > company.peppol_participant_id > VAT > KBO).
// 3. POSTs Billit Order, then sends via Peppol.
// 4. Logs every attempt in billit_api_calls (append-only).

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { isDemoCompany } from "../_shared/demo.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {
  buildBillitOrder,
  billitFetch,
  fetchWithRetry,
  resolvePeppolIdentifier,
  type BillingProfile,
} from "../_shared/billit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[BILLIT] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2025-08-27.basil",
});

const BILLIT_BASE = Deno.env.get("BILLIT_BASE_URL") || "https://api.billit.be";
const BILLIT_KEY = Deno.env.get("BILLIT_API_KEY") || "";
const BILLIT_PARTY = Deno.env.get("BILLIT_PARTY_ID") || "";

async function logCall(args: {
  company_id: string | null;
  stripe_invoice_id: string;
  endpoint: string;
  request_payload: unknown;
  response_status: number;
  response_body: unknown;
  success: boolean;
  error_codes?: string[];
}) {
  await admin.from("billit_api_calls").insert({
    company_id: args.company_id,
    stripe_invoice_id: args.stripe_invoice_id,
    endpoint: args.endpoint,
    request_payload: args.request_payload as Record<string, unknown>,
    response_status: args.response_status,
    response_body: args.response_body as Record<string, unknown>,
    success: args.success,
    error_codes: args.error_codes ?? null,
  });
}

async function fetchPdfBase64(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > 5 * 1024 * 1024) {
      log("pdf_too_large_skip", { size: buf.length });
      return null;
    }
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    return btoa(bin);
  } catch (e) {
    log("pdf_fetch_failed", { err: String(e) });
    return null;
  }
}

async function processInvoice(stripeInvoiceId: string): Promise<{ ok: boolean; reason?: string; billit_order_id?: string }> {
  // Idempotency
  const { data: existing } = await admin
    .from("stripe_invoices")
    .select("id, company_id, billit_order_id, billit_attempts")
    .eq("stripe_invoice_id", stripeInvoiceId)
    .maybeSingle();

  if (!existing) return { ok: false, reason: "invoice_not_found" };
  if (existing.billit_order_id) return { ok: true, reason: "already_sent", billit_order_id: existing.billit_order_id };
  if (!existing.company_id) return { ok: false, reason: "no_company" };

  const companyId = existing.company_id as string;
  if (await isDemoCompany(admin, companyId)) return { ok: false, reason: "demo_company" };

  // Load company + billing profile + peppol
  const [{ data: company }, { data: billingRow }, { data: assertion }] = await Promise.all([
    admin.from("companies").select("kbo_number, btw_number, peppol_participant_id, name, contact_email").eq("id", companyId).maybeSingle(),
    admin.from("v_company_billing").select("*").eq("company_id", companyId).maybeSingle(),
    admin.rpc("assert_billing_complete", { _company_id: companyId }),
  ]);

  const assertJson = (assertion ?? {}) as { ok?: boolean; missing?: string[] };
  if (!assertJson.ok) {
    const err = `Ontbrekende velden: ${(assertJson.missing ?? []).join(", ")}`;
    await admin.from("stripe_invoices").update({
      billit_status: "blocked",
      billit_last_error: err,
      billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: (existing.billit_attempts ?? 0) + 1,
      peppol_status: "blocked",
    }).eq("stripe_invoice_id", stripeInvoiceId);
    await logCall({
      company_id: companyId, stripe_invoice_id: stripeInvoiceId, endpoint: "validate",
      request_payload: assertJson, response_status: 0, response_body: { error: err },
      success: false, error_codes: ["validation_failed"],
    });
    return { ok: false, reason: err };
  }

  const billing: BillingProfile = {
    company_name: (billingRow as Record<string, unknown> | null)?.company_name as string ?? company?.name ?? null,
    vat_number: (billingRow as Record<string, unknown> | null)?.vat_number as string ?? company?.btw_number ?? null,
    billing_email: (billingRow as Record<string, unknown> | null)?.billing_email as string ?? company?.contact_email ?? null,
    contact_name: (billingRow as Record<string, unknown> | null)?.contact_name as string ?? null,
    address_line1: (billingRow as Record<string, unknown> | null)?.address_line1 as string ?? null,
    address_line2: (billingRow as Record<string, unknown> | null)?.address_line2 as string ?? null,
    postal_code: (billingRow as Record<string, unknown> | null)?.postal_code as string ?? null,
    city: (billingRow as Record<string, unknown> | null)?.city as string ?? null,
    country: (billingRow as Record<string, unknown> | null)?.country as string ?? "BE",
    peppol_scheme_id: (billingRow as Record<string, unknown> | null)?.peppol_scheme_id as string ?? null,
    peppol_endpoint_id: (billingRow as Record<string, unknown> | null)?.peppol_endpoint_id as string ?? null,
  };

  const peppol = resolvePeppolIdentifier(billing, company?.peppol_participant_id ?? null, company?.kbo_number ?? null);
  if (!peppol) {
    const err = "Peppol endpoint kon niet bepaald worden";
    await admin.from("stripe_invoices").update({
      billit_status: "blocked", billit_last_error: err, billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: (existing.billit_attempts ?? 0) + 1, peppol_status: "blocked",
    }).eq("stripe_invoice_id", stripeInvoiceId);
    return { ok: false, reason: err };
  }

  // Load full Stripe invoice
  const invoice = await stripe.invoices.retrieve(stripeInvoiceId, {
    expand: ["lines.data.tax_amounts", "lines.data.discount_amounts", "customer", "customer.tax_ids"],
  });

  const pdfBase64 = await fetchPdfBase64(invoice.invoice_pdf ?? null);
  const payload = buildBillitOrder({ invoice, billing, peppol, pdfBase64 });

  if (!BILLIT_KEY || !BILLIT_PARTY) {
    const err = "BILLIT_API_KEY of BILLIT_PARTY_ID ontbreekt";
    await admin.from("stripe_invoices").update({
      billit_status: "blocked", billit_last_error: err, billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: (existing.billit_attempts ?? 0) + 1,
    }).eq("stripe_invoice_id", stripeInvoiceId);
    return { ok: false, reason: err };
  }

  const attempts = (existing.billit_attempts ?? 0) + 1;
  const idempotencyKey = `stripe-${stripeInvoiceId}-a${attempts}`;

  // 1) Create order
  const createRes = await fetchWithRetry(() =>
    billitFetch(BILLIT_BASE, BILLIT_KEY, BILLIT_PARTY, "/v1/orders", { method: "POST", body: payload, idempotencyKey })
  );
  const createOk = createRes.status >= 200 && createRes.status < 300;
  const orderId = createOk ? extractOrderId(createRes.body) : null;

  await logCall({
    company_id: companyId, stripe_invoice_id: stripeInvoiceId,
    endpoint: "POST /v1/orders", request_payload: payload,
    response_status: createRes.status, response_body: createRes.body, success: createOk,
    error_codes: createOk ? undefined : [`http_${createRes.status}`],
  });

  if (!createOk || !orderId) {
    const errMsg = `Billit /orders faalde (HTTP ${createRes.status})`;
    await admin.from("stripe_invoices").update({
      billit_status: "failed", billit_last_error: errMsg,
      billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: (existing.billit_attempts ?? 0) + 1,
      peppol_status: "failed",
    }).eq("stripe_invoice_id", stripeInvoiceId);
    return { ok: false, reason: errMsg };
  }

  // 2) Send via Peppol
  const sendRes = await fetchWithRetry(() =>
    billitFetch(BILLIT_BASE, BILLIT_KEY, BILLIT_PARTY, `/v1/orders/commands/send`, {
      method: "POST",
      body: { Transporttypes: ["Peppol"], OrderIDs: [orderId] },
    })
  );
  const sendOk = sendRes.status >= 200 && sendRes.status < 300;

  await logCall({
    company_id: companyId, stripe_invoice_id: stripeInvoiceId,
    endpoint: "POST /v1/orders/commands/send",
    request_payload: { Transporttypes: ["Peppol"], OrderIDs: [orderId] },
    response_status: sendRes.status, response_body: sendRes.body, success: sendOk,
    error_codes: sendOk ? undefined : [`http_${sendRes.status}`],
  });

  await admin.from("stripe_invoices").update({
    billit_order_id: String(orderId),
    billit_status: sendOk ? "sent" : "send_failed",
    billit_last_error: sendOk ? null : `Billit /send faalde (HTTP ${sendRes.status})`,
    billit_last_attempt_at: new Date().toISOString(),
    billit_attempts: (existing.billit_attempts ?? 0) + 1,
    peppol_status: sendOk ? "sent" : "failed",
    peppol_sent_at: sendOk ? new Date().toISOString() : null,
    peppol_message_id: sendOk ? String(orderId) : null,
  }).eq("stripe_invoice_id", stripeInvoiceId);

  return { ok: sendOk, billit_order_id: String(orderId) };
}

function extractOrderId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  return (b.OrderID as string) ?? (b.OrderId as string) ?? (b.id as string) ?? null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const { isBillitActive } = await import("../_shared/billingProvider.ts");
  if (!(await isBillitActive())) {
    log("skipped_provider_stripe");
    return new Response(JSON.stringify({ skipped: "provider_not_billit" }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const stripeInvoiceId = (body as { stripe_invoice_id?: string }).stripe_invoice_id;
    if (!stripeInvoiceId) {
      return new Response(JSON.stringify({ error: "stripe_invoice_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const result = await processInvoice(stripeInvoiceId);
    return new Response(JSON.stringify(result), {
      status: result.ok ? 200 : 422,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    log("ERROR", { message: e instanceof Error ? e.message : String(e) });
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
