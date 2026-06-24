// send-manual-invoice-to-billit
// Direct flow: manual_invoices → Billit Order → Peppol. No Stripe involved.
//
// Input: { manual_invoice_id: uuid }
// Auth:  service-role (server-to-server) OR authenticated platform_admin.
// Idempotent on manual_invoices.billit_order_id.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {
  buildBillitOrderManual,
  billitFetch,
  fetchWithRetry,
  resolvePeppolIdentifier,
  type BillingProfile,
  type ManualInvoiceInput,
} from "../_shared/billit.ts";
import { requireActiveMandate, SepaMandateMissingError, SEPA_MISSING_CODE, SEPA_MISSING_MESSAGE } from "../_shared/sepa.ts";
import { checkIdempotency, extractOrderId } from "./_logic.ts";


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[BILLIT-MANUAL] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const BILLIT_BASE = Deno.env.get("BILLIT_BASE_URL") || "https://api.billit.be";
const BILLIT_KEY = Deno.env.get("BILLIT_API_KEY") || "";
const BILLIT_PARTY = Deno.env.get("BILLIT_PARTY_ID") || "";

async function logCall(args: {
  company_id: string | null;
  manual_invoice_id: string;
  endpoint: string;
  request_payload: unknown;
  response_status: number;
  response_body: unknown;
  success: boolean;
  error_codes?: string[];
}) {
  await admin.from("billit_api_calls").insert({
    company_id: args.company_id,
    manual_invoice_id: args.manual_invoice_id,
    stripe_invoice_id: null,
    endpoint: args.endpoint,
    request_payload: args.request_payload as Record<string, unknown>,
    response_status: args.response_status,
    response_body: args.response_body as Record<string, unknown>,
    success: args.success,
    error_codes: args.error_codes ?? null,
  });
}

async function processManualInvoice(invoiceId: string): Promise<{ ok: boolean; reason?: string; billit_order_id?: string }> {
  const { data: inv } = await admin
    .from("manual_invoices")
    .select("id, company_id, invoice_number, plan_name, vehicle_count, billing_cycle, period_start, period_end, amount_excl_vat, vat_rate, amount_incl_vat, billit_order_id, billit_attempts, status, created_at, payment_method, sepa_mandate_id")
    .eq("id", invoiceId)
    .maybeSingle();

  const idem = checkIdempotency(inv as { id: string; billit_order_id: string | null } | null);
  if (idem.kind === "not_found") return { ok: false, reason: "invoice_not_found" };
  if (idem.kind === "already_sent") return { ok: true, reason: "already_sent", billit_order_id: idem.billit_order_id };

  const companyId = inv.company_id as string;
  const attempts = (inv.billit_attempts ?? 0) + 1;

  // SEPA mandate gate: when invoice requires direct debit, validate via single source of truth.
  let mandateInfo: { mandate_reference: string; billit_mandate_id: string | null; iban: string; account_holder_name: string } | null = null;
  if (inv.payment_method === "sepa_direct_debit") {
    try {
      const mandate = await requireActiveMandate(admin, companyId, (inv.sepa_mandate_id as string | null) ?? null);
      mandateInfo = {
        mandate_reference: mandate.mandate_reference,
        billit_mandate_id: mandate.billit_mandate_id,
        iban: mandate.iban,
        account_holder_name: mandate.account_holder_name,
      };
    } catch (e) {
      const reason = e instanceof SepaMandateMissingError ? e.reason : "unknown";
      await admin.from("manual_invoices").update({
        billit_status: "blocked",
        billit_last_error: SEPA_MISSING_MESSAGE,
        billit_last_attempt_at: new Date().toISOString(),
        billit_attempts: attempts,
        peppol_status: "blocked",
      }).eq("id", invoiceId);
      await logCall({
        company_id: companyId, manual_invoice_id: invoiceId, endpoint: "mandate_gate",
        request_payload: { payment_method: "sepa_direct_debit", reason },
        response_status: 0, response_body: { error: SEPA_MISSING_MESSAGE, reason },
        success: false, error_codes: [SEPA_MISSING_CODE],
      });
      return { ok: false, reason: SEPA_MISSING_MESSAGE };
    }
  }



  const [{ data: company }, { data: billingRow }, { data: assertion }] = await Promise.all([
    admin.from("companies").select("kbo_number, btw_number, peppol_participant_id, name, contact_email").eq("id", companyId).maybeSingle(),
    admin.from("v_company_billing").select("*").eq("company_id", companyId).maybeSingle(),
    admin.rpc("assert_billing_complete", { _company_id: companyId }),
  ]);

  const assertJson = (assertion ?? {}) as { ok?: boolean; missing?: string[] };
  if (!assertJson.ok) {
    const err = `Ontbrekende velden: ${(assertJson.missing ?? []).join(", ")}`;
    await admin.from("manual_invoices").update({
      billit_status: "blocked",
      billit_last_error: err,
      billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: attempts,
      peppol_status: "blocked",
    }).eq("id", invoiceId);
    await logCall({
      company_id: companyId, manual_invoice_id: invoiceId, endpoint: "validate",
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
    await admin.from("manual_invoices").update({
      billit_status: "blocked", billit_last_error: err, billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: attempts, peppol_status: "blocked",
    }).eq("id", invoiceId);
    return { ok: false, reason: err };
  }

  if (!BILLIT_KEY || !BILLIT_PARTY) {
    const err = "BILLIT_API_KEY of BILLIT_PARTY_ID ontbreekt";
    await admin.from("manual_invoices").update({
      billit_status: "blocked", billit_last_error: err, billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: attempts,
    }).eq("id", invoiceId);
    return { ok: false, reason: err };
  }

  const manualInput: ManualInvoiceInput = {
    invoice_number: inv.invoice_number,
    plan_name: inv.plan_name,
    vehicle_count: inv.vehicle_count,
    billing_cycle: inv.billing_cycle,
    period_start: inv.period_start,
    period_end: inv.period_end,
    amount_excl_vat: Number(inv.amount_excl_vat),
    vat_rate: Number(inv.vat_rate),
    amount_incl_vat: Number(inv.amount_incl_vat),
    issue_date: inv.created_at ? String(inv.created_at).slice(0, 10) : null,
    due_date: null,
  };

  // Load mandate when invoice opts for SEPA direct debit
  let mandateInfo: { mandate_reference: string; billit_mandate_id: string | null; iban: string; account_holder_name: string } | null = null;
  if (inv.payment_method === "sepa_direct_debit") {
    const mandateId = inv.sepa_mandate_id as string | null;
    const mandateQuery = mandateId
      ? admin.from("sepa_mandates").select("mandate_reference, billit_mandate_id, iban, account_holder_name, status").eq("id", mandateId).maybeSingle()
      : admin.from("sepa_mandates").select("mandate_reference, billit_mandate_id, iban, account_holder_name, status").eq("company_id", companyId).eq("status", "active").maybeSingle();
    const { data: mandateRow } = await mandateQuery;
    if (mandateRow && mandateRow.status === "active") {
      mandateInfo = {
        mandate_reference: mandateRow.mandate_reference as string,
        billit_mandate_id: (mandateRow.billit_mandate_id as string | null) ?? null,
        iban: mandateRow.iban as string,
        account_holder_name: mandateRow.account_holder_name as string,
      };
    }
  }

  const payload = buildBillitOrderManual({ manual: manualInput, billing, peppol, mandate: mandateInfo });

  // 1) Create order
  const createRes = await fetchWithRetry(() =>
    billitFetch(BILLIT_BASE, BILLIT_KEY, BILLIT_PARTY, "/v1/orders", { method: "POST", body: payload })
  );
  const createOk = createRes.status >= 200 && createRes.status < 300;
  const orderId = createOk ? extractOrderId(createRes.body) : null;

  await logCall({
    company_id: companyId, manual_invoice_id: invoiceId,
    endpoint: "POST /v1/orders", request_payload: payload,
    response_status: createRes.status, response_body: createRes.body, success: createOk,
    error_codes: createOk ? undefined : [`http_${createRes.status}`],
  });

  if (!createOk || !orderId) {
    const errMsg = `Billit /orders faalde (HTTP ${createRes.status})`;
    await admin.from("manual_invoices").update({
      billit_status: "failed", billit_last_error: errMsg,
      billit_last_attempt_at: new Date().toISOString(),
      billit_attempts: attempts, peppol_status: "failed",
    }).eq("id", invoiceId);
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
    company_id: companyId, manual_invoice_id: invoiceId,
    endpoint: "POST /v1/orders/commands/send",
    request_payload: { Transporttypes: ["Peppol"], OrderIDs: [orderId] },
    response_status: sendRes.status, response_body: sendRes.body, success: sendOk,
    error_codes: sendOk ? undefined : [`http_${sendRes.status}`],
  });

  const update: Record<string, unknown> = {
    billit_order_id: String(orderId),
    billit_status: sendOk ? "sent" : "send_failed",
    billit_last_error: sendOk ? null : `Billit /send faalde (HTTP ${sendRes.status})`,
    billit_last_attempt_at: new Date().toISOString(),
    billit_attempts: attempts,
    peppol_status: sendOk ? "sent" : "failed",
    peppol_sent_at: sendOk ? new Date().toISOString() : null,
    peppol_message_id: sendOk ? String(orderId) : null,
  };
  // On successful Peppol send, also flip the manual_invoices business status.
  if (sendOk && inv.status === "to_send") {
    update.status = "sent";
    update.sent_at = new Date().toISOString();
  }

  await admin.from("manual_invoices").update(update).eq("id", invoiceId);

  return { ok: sendOk, billit_order_id: String(orderId) };
}

async function isAuthorized(req: Request): Promise<{ ok: boolean; reason?: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return { ok: false, reason: "missing_auth" };
  const token = authHeader.slice(7);
  if (token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return { ok: true };

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) return { ok: false, reason: "invalid_jwt" };
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: data.claims.sub, _role: "platform_admin" });
  return isAdmin ? { ok: true } : { ok: false, reason: "not_admin" };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const auth = await isAuthorized(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.reason ?? "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const manualInvoiceId = (body as { manual_invoice_id?: string }).manual_invoice_id;
    if (!manualInvoiceId) {
      return new Response(JSON.stringify({ error: "manual_invoice_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await processManualInvoice(manualInvoiceId);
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
