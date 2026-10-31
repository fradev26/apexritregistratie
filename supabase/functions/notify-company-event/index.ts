// notify-company-event — vervangt rechtstreekse aanroepen van send-transactional-email
// vanuit de app (K4). Login als manager van het bedrijf (of platform_admin) verplicht.
// Enkel een vaste lijst gebeurtenissen; ontvanger en inhoud komen uit de database.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { isDemoCompany } from "../_shared/demo.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser, getRoles } from "../_shared/auth.ts";
import { noticeDeadline } from './deadline.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const EVENTS = new Set(["api-broken-alert", "activation-receipt", "billing-setup-required"]);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const auth = await requireUser(req, admin, corsHeaders);
  if (auth instanceof Response) return auth;

  const body = await req.json().catch(() => ({}));
  const event = typeof body?.event === "string" ? body.event : "";
  const companyId = typeof body?.companyId === "string" ? body.companyId : "";
  if (!EVENTS.has(event) || !companyId) return json(400, { error: "invalid_event" });

  const roles = await getRoles(admin, auth.userId);
  const allowed = roles.some(
    (r) => r.role === "platform_admin" || (r.role === "company_manager" && r.company_id === companyId),
  );
  if (!allowed) return json(403, { error: "Forbidden" });
  if (event === 'billing-setup-required') {
    if (!roles.some(r => r.role === 'platform_admin')) return json(403, { error: 'Forbidden' });
    const { data: gate, error: gateError } = await admin.rpc('billing_gate_status', { _company_id: companyId });
    if (gateError || !gate || gate.state === 'ok') return json(409, { error: 'billing_setup_not_required' });
    const { data: c, error: companyError } = await admin.from('companies').select('*').eq('id', companyId).maybeSingle();
    if (companyError || !c || c.is_demo || c.is_internal) return json(409, { error: 'invalid_company' });
    const { data: billing } = await admin.from('v_company_billing').select('billing_email').eq('company_id', companyId).maybeSingle();
    const recipient = billing?.billing_email || c.contact_email;
    if (!recipient) return json(422, { error: 'no_recipient' });
    const sentAt = c.billing_notice_sent_at ?? new Date().toISOString();
    const deadline = noticeDeadline(sentAt, c.billing_block_after);
    const lang = c.language === 'en' || c.language === 'fr' ? c.language : 'nl';
    const { data: sent, error: sendError } = await admin.functions.invoke('send-transactional-email', {
      body: { templateName: event, recipientEmail: recipient, idempotencyKey: `billing-setup-${companyId}-${sentAt}-${deadline}`, templateData: { companyName: c.name, language: lang, deadline: new Date(deadline).toLocaleString(`${lang}-BE`, { timeZone: 'Europe/Brussels', dateStyle: 'long', timeStyle: 'short' }), managerUrl: 'https://apextracker.be/manager' } },
    });
    if (sendError || !sent?.success) return json(500, { error: 'notice_not_sent' });
    const { error: noticeError } = await admin.from('companies').update({ billing_notice_sent_at: sentAt }).eq('id', companyId).is('billing_notice_sent_at', null);
    if (noticeError) return json(500, { error: 'notice_record_failed' });
    return json(200, { success: true, queued: true, deadline });
  }
  if (await isDemoCompany(admin, companyId)) return json(200, { success: false, reason: "demo_company" });

  const { data: company } = await admin
    .from("companies")
    .select("name, contact_email, billing_cycle, selected_plan_id, billing_activated_at")
    .eq("id", companyId)
    .maybeSingle();
  if (!company?.contact_email) return json(200, { success: false, reason: "no_recipient" });

  let templateData: Record<string, unknown> = {};
  let idempotencyKey = "";

  if (event === "api-broken-alert") {
    const today = new Date().toISOString().slice(0, 10);
    const { data: lastError } = await admin
      .from("chiron_api_calls")
      .select("created_at, error_codes, http_status")
      .eq("company_id", companyId)
      .eq("success", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    idempotencyKey = `api-broken-${companyId}-${today}`;
    templateData = {
      companyName: company.name ?? "Uw bedrijf",
      lastErrorAt: lastError?.created_at ? new Date(lastError.created_at).toLocaleString("nl-BE", { timeZone: "Europe/Brussels" }) : undefined,
      lastErrorCode: lastError?.error_codes?.[0] ?? undefined,
      lastErrorMessage: lastError?.http_status ? `HTTP ${lastError.http_status}` : undefined,
    };
  } else {
    if (!company.billing_activated_at) return json(200, { success: false, reason: "not_activated" });
    const { count: vehicleCount } = await admin
      .from("vehicles")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId);
    idempotencyKey = `activation-${companyId}-${company.billing_activated_at}`;
    templateData = {
      companyName: company.name ?? "Uw bedrijf",
      planName: company.selected_plan_id ?? "Plan",
      vehicleCount: vehicleCount ?? 0,
      billingCycle: company.billing_cycle ?? "monthly",
      activatedAt: new Date(company.billing_activated_at).toLocaleDateString("nl-BE", { timeZone: "Europe/Brussels" }),
    };
  }

  const { error } = await admin.functions.invoke("send-transactional-email", {
    body: { templateName: event, recipientEmail: company.contact_email, idempotencyKey, templateData },
  });
  if (error) return json(500, { error: "send_failed" });
  return json(200, { success: true });
});
