import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { requireServiceRole, escapeHtml } from "../_shared/auth.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// K4: enkel nog intern aanroepbaar (service role). De server haalt ontvanger,
// naam en bedrijf zelf uit de database. Geen wachtwoorden meer in mails.

interface DriverCredentialsEmailRequest {
  driverId: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = requireServiceRole(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { driverId }: DriverCredentialsEmailRequest = await req.json();
    if (!driverId) {
      return new Response(
        JSON.stringify({ success: false, error: "driverId is verplicht" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Ontvanger en namen uit de database — nooit uit de request
    const { data: driver } = await supabase
      .from("drivers")
      .select("name, user_id")
      .eq("id", driverId)
      .maybeSingle();
    if (!driver?.user_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Chauffeur heeft geen login" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    const { data: user } = await supabase.rpc("admin_find_user_by_email", { _email: " " }).maybeSingle().catch(() => ({ data: null }));
    // e-mail via auth users ophalen:
    const { data: authUser } = await supabase
      .schema("auth")
      .from("users")
      .select("email")
      .eq("id", driver.user_id)
      .maybeSingle();
    if (!authUser?.email) {
      return new Response(
        JSON.stringify({ success: false, error: "Geen e-mailadres gevonden" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    const email = authUser.email as string;
    const driverName = driver.name ?? "chauffeur";

    const forgotUrl = `${"https://apextracker.be"}/forgot-password?return=/driver`;
    const driverAppUrl = "https://apextracker.be/driver";

    const safeDriverName = escapeHtml(driverName);

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [email],
      subject: `APEX Tracker - Inloggegevens voor ${safeDriverName}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>APEX Tracker Inloggegevens</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://apextracker.be/apex-logo.png" alt="APEX Tracker" style="height: 50px; width: auto;">
          </div>

          <h1 style="color: #1a1a2e; font-size: 24px; margin-bottom: 20px;">Hallo ${safeDriverName}!</h1>

          <p style="margin-bottom: 20px;">
            Er is een login voor je aangemaakt of opnieuw aangevraagd voor APEX Tracker. Je ontvangt (of ontving) een uitnodiging om je wachtwoord zelf in te stellen.
          </p>

          <p style="margin-bottom: 20px;"><strong>Email:</strong> ${escapeHtml(email)}</p>

          <div style="text-align: center; margin-bottom: 15px;">
            <a href="${driverAppUrl}"
               style="display: inline-block; background-color: #0ea5e9; color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px;">
              Naar de Driver App
            </a>
          </div>

          <div style="text-align: center; margin-bottom: 25px;">
            <a href="${forgotUrl}"
               style="display: inline-block; background-color: transparent; color: #0ea5e9; text-decoration: underline; padding: 10px 20px; font-size: 14px;">
              Wachtwoord vergeten? Klik hier om te resetten
            </a>
          </div>

          <hr style="border: none; border-top: 1px solid #e9ecef; margin: 30px 0;">

          <p style="font-size: 13px; color: #6c757d; text-align: center;">
            Als je vragen hebt, neem dan contact op met je werkgever of stuur een email naar
            <a href="mailto:support@apextracker.be" style="color: #0ea5e9;">support@apextracker.be</a>.
          </p>

          <p style="font-size: 12px; color: #adb5bd; text-align: center; margin-top: 20px;">
            © ${new Date().getFullYear()} APEX Tracker - Ritregistratie voor Vlaamse taxi-exploitanten
          </p>
        </body>
        </html>
      `,
    });

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error sending driver credentials email");
    return new Response(
      JSON.stringify({ success: false, error: "Interne fout" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
