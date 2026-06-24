// retry-billit-invoice — admin-only re-trigger for blocked/failed Billit sends.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const billitEnabled = (Deno.env.get("BILLIT_DISPATCH_ENABLED") || "false").toLowerCase() === "true";
  if (!billitEnabled) {
    return new Response(JSON.stringify({ skipped: "billit_disabled" }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: claims } = await supabase.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (!claims?.claims?.sub) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: claims.claims.sub, _role: "platform_admin" });
    if (!isAdmin) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { stripe_invoice_id, manual_invoice_id } = await req.json();
    if (!stripe_invoice_id && !manual_invoice_id) {
      return new Response(JSON.stringify({ error: "stripe_invoice_id or manual_invoice_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (manual_invoice_id) {
      await admin.from("manual_invoices").update({ billit_order_id: null, billit_status: "pending", billit_last_error: null }).eq("id", manual_invoice_id);
      const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-manual-invoice-to-billit`;
      const res = await fetch(fnUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
        body: JSON.stringify({ manual_invoice_id }),
      });
      const body = await res.json();
      return new Response(JSON.stringify(body), { status: res.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Clear billit_order_id so processInvoice re-runs
    await admin.from("stripe_invoices").update({ billit_order_id: null, billit_status: "pending", billit_last_error: null }).eq("stripe_invoice_id", stripe_invoice_id);

    const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-invoice-to-billit`;
    const res = await fetch(fnUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
      body: JSON.stringify({ stripe_invoice_id }),
    });
    const body = await res.json();
    return new Response(JSON.stringify(body), { status: res.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
