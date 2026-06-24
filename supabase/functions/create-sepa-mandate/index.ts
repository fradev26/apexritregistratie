// create-sepa-mandate
// Creates (or returns the existing active) SEPA CORE mandate for a company.
// Input: { company_id, iban, account_holder_name, account_country, accept_terms, source? }
// Auth:  authenticated manager of that company, or platform_admin / service-role.
// Idempotent: if an active mandate already exists for the company, it's returned untouched.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://esm.sh/zod@3.23.8";
import { billitFetch, fetchWithRetry } from "../_shared/billit.ts";
import { generateMandateReference, isValidMandateReference } from "../_shared/sepa.ts";


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const BILLIT_BASE = Deno.env.get("BILLIT_BASE_URL") || "https://api.billit.be";
const BILLIT_KEY = Deno.env.get("BILLIT_API_KEY") || "";
const BILLIT_PARTY = Deno.env.get("BILLIT_PARTY_ID") || "";

const SEPA_COUNTRIES = new Set([
  "AT","BE","BG","CH","CY","CZ","DE","DK","EE","ES","FI","FR","GB","GI","GR",
  "HR","HU","IE","IS","IT","LI","LT","LU","LV","MC","MT","NL","NO","PL","PT",
  "RO","SE","SI","SK","SM","VA",
]);

const IBAN_LENGTHS: Record<string, number> = {
  AT:20,BE:16,BG:22,CH:21,CY:28,CZ:24,DE:22,DK:18,EE:20,ES:24,FI:18,FR:27,
  GB:22,GI:23,GR:27,HR:21,HU:28,IE:22,IS:26,IT:27,LI:21,LT:20,LU:20,LV:21,
  MC:27,MT:31,NL:18,NO:15,PL:28,PT:25,RO:24,SE:24,SI:19,SK:24,SM:27,VA:22,
};

function normalizeIban(v: string): string {
  return (v ?? "").replace(/[\s\-._]/g, "").toUpperCase();
}

function isValidIban(input: string): boolean {
  const v = normalizeIban(input);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(v)) return false;
  const len = IBAN_LENGTHS[v.slice(0, 2)];
  if (!len || v.length !== len) return false;
  const rearranged = v.slice(4) + v.slice(0, 4);
  let expanded = "";
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) expanded += String(code - 55);
    else if (code >= 48 && code <= 57) expanded += ch;
    else return false;
  }
  let remainder = 0;
  for (let i = 0; i < expanded.length; i += 7) {
    remainder = Number(String(remainder) + expanded.slice(i, i + 7)) % 97;
  }
  return remainder === 1;
}

const InputSchema = z.object({
  company_id: z.string().uuid(),
  iban: z.string().min(15).max(40),
  account_holder_name: z.string().trim().min(2).max(120),
  account_country: z.string().length(2),
  accept_terms: z.literal(true),
  source: z.enum(["apex_onboarding_ui", "apex_settings_ui", "admin"]).optional(),
});

async function authorize(req: Request, companyId: string): Promise<{ ok: boolean; userId?: string; reason?: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return { ok: false, reason: "missing_auth" };
  const token = authHeader.slice(7);
  if (token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return { ok: true };

  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await supa.auth.getClaims(token);
  if (error || !data?.claims?.sub) return { ok: false, reason: "invalid_jwt" };
  const userId = data.claims.sub as string;

  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userId, _role: "platform_admin" });
  if (isAdmin) return { ok: true, userId };

  const { data: roleRow } = await admin
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "company_manager")
    .eq("company_id", companyId)
    .maybeSingle();
  if (roleRow) return { ok: true, userId };
  return { ok: false, reason: "not_authorized" };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = InputSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "invalid_input", details: parsed.error.flatten() }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { company_id, account_holder_name, account_country, source } = parsed.data;
    const iban = normalizeIban(parsed.data.iban);

    if (!isValidIban(iban)) {
      return new Response(JSON.stringify({ error: "invalid_iban" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const country = account_country.toUpperCase();
    if (!SEPA_COUNTRIES.has(country)) {
      return new Response(JSON.stringify({ error: "country_not_sepa" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const auth = await authorize(req, company_id);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.reason ?? "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Idempotency: existing active mandate for this company
    const { data: existing } = await admin
      .from("sepa_mandates")
      .select("id, status, billit_mandate_id, iban, mandate_reference")
      .eq("company_id", company_id)
      .eq("status", "active")
      .maybeSingle();
    if (existing) {
      return new Response(JSON.stringify({ ok: true, already_active: true, mandate: existing }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: company } = await admin
      .from("companies")
      .select("name")
      .eq("id", company_id)
      .maybeSingle();

    let mandateReference: string;
    try {
      mandateReference = await generateMandateReference(admin, company_id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const status = msg === "prefix_not_configured" ? 409 : 500;
      return new Response(
        JSON.stringify({
          error: msg,
          hint: msg === "prefix_not_configured"
            ? "Configureer eerst companies.sepa_mandate_ref_prefix (bv. FRADES-2026) in instellingen."
            : undefined,
        }),
        { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (!isValidMandateReference(mandateReference)) {
      return new Response(
        JSON.stringify({ error: "generated_reference_invalid", value: mandateReference }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const consentIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const consentUserAgent = req.headers.get("user-agent") ?? null;


    const { data: inserted, error: insertErr } = await admin
      .from("sepa_mandates")
      .insert({
        company_id,
        mandate_reference: mandateReference,
        iban,
        account_holder_name,
        account_country: country,
        company_name_snapshot: company?.name ?? null,
        source: source ?? "apex_onboarding_ui",
        consent_ip: consentIp,
        consent_user_agent: consentUserAgent,
        status: "pending_activation",
      })
      .select()
      .single();

    if (insertErr || !inserted) {
      return new Response(JSON.stringify({ error: "insert_failed", details: insertErr?.message }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Try to register with Billit (best-effort — if creds missing or call fails we still keep mandate
    // active locally; admin can sync later)
    let billitMandateId: string | null = null;
    let activated = true;
    let failureReason: string | null = null;

    if (BILLIT_KEY && BILLIT_PARTY) {
      const payload = {
        MandateReference: mandateReference,
        MandateType: "SEPA_CORE",
        IBAN: iban,
        AccountHolderName: account_holder_name,
        CountryCode: country,
        SignedAt: new Date().toISOString(),
      };
      const res = await fetchWithRetry(() =>
        billitFetch(BILLIT_BASE, BILLIT_KEY, BILLIT_PARTY, "/v1/mandates", { method: "POST", body: payload })
      );
      const okHttp = res.status >= 200 && res.status < 300;
      if (okHttp) {
        const body = res.body as Record<string, unknown> | null;
        billitMandateId = (body?.MandateID ?? body?.MandateId ?? body?.id ?? null) as string | null;
        if (billitMandateId !== null) billitMandateId = String(billitMandateId);
      } else {
        failureReason = `Billit /v1/mandates HTTP ${res.status}`;
        activated = false;
      }

      await admin.from("billit_api_calls").insert({
        company_id,
        manual_invoice_id: null,
        stripe_invoice_id: null,
        endpoint: "POST /v1/mandates",
        request_payload: payload as Record<string, unknown>,
        response_status: res.status,
        response_body: res.body as Record<string, unknown>,
        success: okHttp,
        error_codes: okHttp ? null : [`http_${res.status}`],
      });
    }

    const { data: updated } = await admin
      .from("sepa_mandates")
      .update({
        status: activated ? "active" : "failed",
        signed_at: activated ? new Date().toISOString() : null,
        billit_mandate_id: billitMandateId,
        failure_reason: failureReason,
      })
      .eq("id", inserted.id)
      .select()
      .single();

    return new Response(JSON.stringify({ ok: activated, mandate: updated }), {
      status: activated ? 200 : 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[create-sepa-mandate] error", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
