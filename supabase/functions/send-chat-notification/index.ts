import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { requireServiceRole } from "../_shared/auth.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TranscriptItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const BodySchema = z.object({
  companyId: z.string().uuid().optional(),
  companyName: z.string().optional(),
  kboNumber: z.string().optional(),
  userName: z.string().optional(),
  userEmail: z.string().optional(),
  userPhone: z.string().optional(),
  reason: z.string().min(1),
  summary: z.string().min(1),
  transcript: z.array(TranscriptItemSchema).default([]),
});

const REASON_LABELS: Record<string, string> = {
  call_request: "Telefonisch contact gevraagd",
  email_request: "E-mail contact gevraagd",
  demo_request: "Demo aangevraagd",
  quote_request: "Offerte aangevraagd",
  general_help: "Algemene hulpvraag",
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

async function logEmail(
  supabase: SupabaseClient,
  status: "sent" | "failed" | "rate_limited",
  recipient: string,
  metadata: Record<string, unknown>,
  errorMessage?: string,
  messageId?: string,
) {
  try {
    await supabase.from("email_send_log").insert({
      template_name: "chat_contact_request",
      recipient_email: recipient,
      status,
      message_id: messageId ?? null,
      error_message: errorMessage ?? null,
      metadata,
    });
  } catch (err) {
    console.error("Failed to write email_send_log:", err);
  }
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // K4: enkel interne aanroep (service role)
  const denied = requireServiceRole(req, corsHeaders);
  if (denied) return denied;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = parsed.data;
    const recipient = "taxi@frades.be";
    const reasonLabel = REASON_LABELS[data.reason] ?? data.reason;
    const companyLabel = data.companyName ?? "Onbekend bedrijf";

    // Rate limit: max 1 per company per 30 min
    if (data.companyId) {
      const { count } = await supabase
        .from("email_send_log")
        .select("id", { count: "exact", head: true })
        .eq("template_name", "chat_contact_request")
        .eq("status", "sent")
        .gte("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString())
        .filter("metadata->>company_id", "eq", data.companyId);

      if ((count ?? 0) >= 1) {
        await logEmail(supabase, "rate_limited", recipient, {
          company_id: data.companyId,
          company_name: companyLabel,
          reason: data.reason,
        });
        return new Response(
          JSON.stringify({ success: false, rate_limited: true }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const transcriptHtml = data.transcript.length === 0
      ? '<p style="margin:0;color:#9ca3af;font-style:italic;">Geen transcript beschikbaar</p>'
      : data.transcript.slice(-8).map((m) => `
        <div style="margin-bottom:8px;padding:10px 12px;border-radius:6px;background-color:${m.role === 'user' ? '#eff6ff' : '#f3f4f6'};">
          <div style="font-size:11px;font-weight:600;color:${m.role === 'user' ? '#1e40af' : '#374151'};margin-bottom:4px;text-transform:uppercase;">${m.role === 'user' ? 'Gebruiker' : 'Assistent'}</div>
          <div style="font-size:13px;color:#1f2937;line-height:1.5;white-space:pre-wrap;">${escapeHtml(m.content)}</div>
        </div>`).join("");

    const subject = `Nieuwe contactaanvraag via AI chatbot — ${reasonLabel} — ${companyLabel}`;

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;margin:0;padding:0;background-color:#f4f4f5;">
  <div style="max-width:640px;margin:0 auto;padding:32px 16px;">
    <div style="background-color:white;border-radius:12px;padding:32px;box-shadow:0 4px 6px rgba(0,0,0,0.08);">
      <h1 style="color:#1a1a2e;font-size:20px;margin:0 0 8px;">📞 Nieuwe contactaanvraag</h1>
      <p style="color:#6b7280;font-size:13px;margin:0 0 24px;">Via de AI-chatbot · ${new Date().toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' })}</p>

      <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:14px;border-radius:6px;margin-bottom:20px;">
        <p style="margin:0;font-weight:600;color:#92400e;font-size:14px;">${escapeHtml(reasonLabel)}</p>
      </div>

      <h2 style="font-size:14px;color:#374151;margin:20px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Bedrijf</h2>
      <table style="width:100%;font-size:14px;color:#1f2937;border-collapse:collapse;">
        <tr><td style="padding:4px 0;color:#6b7280;width:140px;">Naam:</td><td style="padding:4px 0;font-weight:500;">${escapeHtml(companyLabel)}</td></tr>
        ${data.kboNumber ? `<tr><td style="padding:4px 0;color:#6b7280;">KBO:</td><td style="padding:4px 0;">${escapeHtml(data.kboNumber)}</td></tr>` : ''}
        ${data.companyId ? `<tr><td style="padding:4px 0;color:#6b7280;">ID:</td><td style="padding:4px 0;font-family:monospace;font-size:12px;color:#9ca3af;">${escapeHtml(data.companyId)}</td></tr>` : ''}
      </table>

      <h2 style="font-size:14px;color:#374151;margin:20px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Contactgegevens</h2>
      <table style="width:100%;font-size:14px;color:#1f2937;border-collapse:collapse;">
        ${data.userName ? `<tr><td style="padding:4px 0;color:#6b7280;width:140px;">Naam:</td><td style="padding:4px 0;font-weight:500;">${escapeHtml(data.userName)}</td></tr>` : ''}
        ${data.userEmail ? `<tr><td style="padding:4px 0;color:#6b7280;">E-mail:</td><td style="padding:4px 0;"><a href="mailto:${escapeHtml(data.userEmail)}" style="color:#3b82f6;">${escapeHtml(data.userEmail)}</a></td></tr>` : ''}
        ${data.userPhone ? `<tr><td style="padding:4px 0;color:#6b7280;">Telefoon:</td><td style="padding:4px 0;"><a href="tel:${escapeHtml(data.userPhone)}" style="color:#3b82f6;">${escapeHtml(data.userPhone)}</a></td></tr>` : ''}
        ${(!data.userName && !data.userEmail && !data.userPhone) ? `<tr><td colspan="2" style="padding:4px 0;color:#9ca3af;font-style:italic;">Geen contactgegevens opgegeven</td></tr>` : ''}
      </table>

      <h2 style="font-size:14px;color:#374151;margin:20px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Samenvatting</h2>
      <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:12px;font-size:14px;color:#1f2937;line-height:1.5;white-space:pre-wrap;">${escapeHtml(data.summary)}</div>

      <h2 style="font-size:14px;color:#374151;margin:20px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Chat transcript (laatste ${Math.min(data.transcript.length, 8)})</h2>
      ${transcriptHtml}

      <div style="text-align:center;margin-top:28px;">
        <a href="https://apextracker.be/admin" style="display:inline-block;background-color:#3b82f6;color:white;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:14px;">Bekijk in Admin Dashboard</a>
      </div>

      <p style="text-align:center;color:#9ca3af;font-size:11px;margin-top:24px;">Automatische notificatie · APEX Tracker</p>
    </div>
  </div>
</body></html>`;

    // Retry loop: 3 attempts with exponential backoff
    const delays = [1000, 3000, 9000];
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await resend.emails.send({
          from: "APEX Tracker <noreply@apextracker.be>",
          to: [recipient],
          subject,
          html,
          reply_to: data.userEmail,
        });

        if (res.error) {
          throw new Error(typeof res.error === "string" ? res.error : JSON.stringify(res.error));
        }

        await logEmail(supabase, "sent", recipient, {
          company_id: data.companyId,
          company_name: companyLabel,
          reason: data.reason,
          attempt: attempt + 1,
        }, undefined, res.data?.id);

        return new Response(
          JSON.stringify({ success: true, message_id: res.data?.id }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (err) {
        lastError = err;
        console.error(`Resend attempt ${attempt + 1} failed:`, err);
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
        }
      }
    }

    const errorMsg = lastError instanceof Error ? lastError.message : String(lastError);
    await logEmail(supabase, "failed", recipient, {
      company_id: data.companyId,
      company_name: companyLabel,
      reason: data.reason,
      attempts: 3,
    }, errorMsg);

    return new Response(
      JSON.stringify({ error: "Kon notificatie niet verzenden na 3 pogingen" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending chat notification:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Onbekende fout" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
