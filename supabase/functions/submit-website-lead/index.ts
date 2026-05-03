// submit-website-lead — publieke endpoint voor "website aanvragen" leads.
// verify_jwt = false (publiek). Anti-spam: honeypot + DB rate limit.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  company_name: z.string().trim().min(1).max(150),
  contact_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  tenant_id: z.string().uuid().nullable().optional(),
  website: z.string().optional(), // honeypot
});

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const json = await req.json().catch(() => null);
    const parsed = Body.safeParse(json);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsed.error.flatten() }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const data = parsed.data;

    // Honeypot — silently accept, do not insert
    if (data.website && data.website.length > 0) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const day = new Date().toISOString().slice(0, 10);
    const ip_hash = ip ? await sha256(`${ip}:${day}`) : null;
    const user_agent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { error } = await supabase.from("website_leads").insert({
      company_name: data.company_name,
      contact_name: data.contact_name,
      email: data.email,
      phone: data.phone || null,
      message: data.message || null,
      tenant_id: data.tenant_id ?? null,
      status: "new",
      user_agent,
      ip_hash,
    });

    if (error) {
      console.error("website_leads insert failed", error.message);
      return new Response(JSON.stringify({ error: "Kon aanvraag niet opslaan" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Best-effort admin notification (non-blocking)
    const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (adminEmail && resendKey) {
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "APEX Tracker <noreply@apextracker.be>",
          to: [adminEmail],
          subject: `Nieuwe website-aanvraag: ${data.company_name}`,
          text:
            `Bedrijf: ${data.company_name}\n` +
            `Contact: ${data.contact_name}\n` +
            `E-mail: ${data.email}\n` +
            `Telefoon: ${data.phone || "-"}\n` +
            `Tenant: ${data.tenant_id || "-"}\n\n` +
            `Bericht:\n${data.message || "-"}`,
        }),
      }).catch(() => {});
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("submit-website-lead error", (e as Error).message);
    return new Response(JSON.stringify({ error: "Onverwachte fout" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
