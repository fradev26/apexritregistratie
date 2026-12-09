import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { requireServiceRole, escapeHtml } from "../_shared/auth.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RegistrationNotificationRequest {
  failed?: boolean;
  reason?: string;
  companyName: string;
  kboNumber: string;
  btwNumber?: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (!adminEmail) {
    console.error("ADMIN_NOTIFICATION_EMAIL not configured");
    return new Response(
      JSON.stringify({ error: "Admin email not configured" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }

  // Both modes are internal (service-role) calls only — called from create-manager-user,
  // never from the browser — so this endpoint can never act as an open mail relay.
  const denied = requireServiceRole(req, corsHeaders);
  if (denied) return denied;

  try {
    const data: RegistrationNotificationRequest = await req.json();

    // Failed public registration: at most one mail per e-mail address per hour
    // (Resend idempotency key), all fields HTML-escaped.
    if (data.failed === true) {
      const hour = new Date().toISOString().slice(0, 13);
      const who = (data.contactEmail || "onbekend").toLowerCase();
      const row = (label: string, value?: string | null) =>
        value ? `<tr><td style="padding:6px 12px 6px 0;color:#71717a">${label}</td><td style="padding:6px 0">${escapeHtml(value)}</td></tr>` : "";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY") ?? ""}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `registration-failed/${who}/${hour}`.slice(0, 256),
        },
        body: JSON.stringify({
          from: "APEX Tracker <noreply@apextracker.be>",
          to: [adminEmail],
          subject: `⚠️ Mislukte registratie: ${(data.companyName || who).slice(0, 80)}`,
          html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px">
<h2 style="color:#b91c1c">Een registratie op apextracker.be is mislukt</h2>
<p>De klant kreeg een foutmelding en zit mogelijk vast. Neem binnen het uur contact op.</p>
<table>${row("Bedrijfsnaam", data.companyName)}${row("KBO-nummer", data.kboNumber)}${row("E-mailadres", data.contactEmail)}${row("Telefoon", data.contactPhone)}${row("Reden", data.reason)}${row("Uur (UTC)", hour + ":00")}</table>
<p style="color:#71717a;font-size:12px">Maximaal één melding per e-mailadres per uur. Het wachtwoord wordt nooit meegestuurd.</p></div>`,
        }),
      });
      // 409 = same key within 24 h (already notified this hour): not an error for the caller.
      return new Response(JSON.stringify({ success: res.ok || res.status === 409 }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [adminEmail],
      subject: `🆕 Nieuwe registratie: ${String(data.companyName ?? "").replace(/[\r\n]+/g, " ").slice(0, 80)}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #18181b; margin: 0; font-size: 28px;">🚗 APEX Tracker</h1>
                <p style="color: #71717a; margin-top: 8px;">Platform Notificatie</p>
              </div>
              
              <div style="background: linear-gradient(135deg, #dbeafe, #bfdbfe); border-radius: 12px; padding: 20px; margin-bottom: 25px; border: 1px solid #93c5fd;">
                <h2 style="color: #1e40af; margin: 0 0 5px 0; font-size: 18px;">📥 Nieuwe Registratie</h2>
                <p style="color: #1e40af; margin: 0; font-size: 14px;">Er is een nieuw bedrijf geregistreerd</p>
              </div>
              
              <h3 style="color: #18181b; margin-bottom: 15px; font-size: 16px;">Bedrijfsgegevens:</h3>
              
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a; width: 140px;">Bedrijfsnaam</td>
                  <td style="padding: 12px 0; color: #18181b; font-weight: 600;">${escapeHtml(data.companyName)}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a;">KBO-nummer</td>
                  <td style="padding: 12px 0; color: #18181b; font-family: monospace;">${escapeHtml(data.kboNumber)}</td>
                </tr>
                ${data.btwNumber ? `
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a;">BTW-nummer</td>
                  <td style="padding: 12px 0; color: #18181b; font-family: monospace;">${escapeHtml(data.btwNumber)}</td>
                </tr>
                ` : ''}
              </table>
              
              <h3 style="color: #18181b; margin-bottom: 15px; font-size: 16px;">Contactpersoon:</h3>
              
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a; width: 140px;">Naam</td>
                  <td style="padding: 12px 0; color: #18181b; font-weight: 600;">${escapeHtml(data.contactName)}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a;">E-mail</td>
                  <td style="padding: 12px 0;">
                    <a href="mailto:${escapeHtml(data.contactEmail)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(data.contactEmail)}</a>
                  </td>
                </tr>
                ${data.contactPhone ? `
                <tr style="border-bottom: 1px solid #e4e4e7;">
                  <td style="padding: 12px 0; color: #71717a;">Telefoon</td>
                  <td style="padding: 12px 0;">
                    <a href="tel:${escapeHtml(data.contactPhone)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(data.contactPhone)}</a>
                  </td>
                </tr>
                ` : ''}
              </table>
              
              <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin-bottom: 20px; border: 1px solid #fcd34d;">
                <p style="color: #92400e; margin: 0; font-size: 14px;">
                  ⏰ <strong>Actie vereist:</strong> Neem binnen 2 werkdagen contact op met dit bedrijf.
                </p>
              </div>
              
              <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                <p style="color: #71717a; font-size: 12px; margin: 0; text-align: center;">
                  Dit is een automatische notificatie van het APEX Tracker platform.
                </p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Registration notification sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-registration-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
