import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { requireServiceRole, escapeHtml } from "../_shared/auth.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  email: string;
  contactName: string;
  companyName: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // K4: enkel interne aanroep (service role)
  const denied = requireServiceRole(req, corsHeaders);
  if (denied) return denied;

  try {
    const raw: WelcomeEmailRequest = await req.json();
    const email = raw.email;
    const contactName = escapeHtml(raw.contactName);
    const companyName = escapeHtml(raw.companyName);

    if (!email || !contactName || !companyName) {
      return new Response(
        JSON.stringify({ error: "Alle velden zijn verplicht" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const appUrl = "https://apextracker.be";

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [email],
      subject: `Welkom bij APEX Tracker, ${contactName}!`,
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
              
              <!-- Logo -->
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #3b82f6; margin: 0; font-size: 28px;">🎉 APEX Tracker</h1>
              </div>
              
              <!-- Welcome Message -->
              <h2 style="color: #18181b; margin-bottom: 20px; font-size: 24px;">
                Welkom aan boord, ${contactName}!
              </h2>
              
              <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                Gefeliciteerd! Uw account voor <strong>${companyName}</strong> is succesvol aangemaakt. 
                U bent nu klaar om automatische Chiron-ritregistratie te gebruiken.
              </p>
              
              <!-- Quick Start Section -->
              <div style="background-color: #f0fdf4; border-radius: 8px; padding: 24px; margin-bottom: 30px;">
                <h3 style="color: #166534; font-size: 18px; margin: 0 0 15px 0;">
                  🚀 Snelstart in 4 stappen
                </h3>
                <ol style="color: #166534; font-size: 14px; line-height: 2; padding-left: 20px; margin: 0;">
                  <li><strong>Login</strong> op uw manager dashboard</li>
                  <li><strong>Voeg voertuigen toe</strong> met nummerplaten</li>
                  <li><strong>Registreer chauffeurs</strong> en maak accounts aan</li>
                  <li><strong>Koppel Chiron</strong> met uw API credentials</li>
                </ol>
              </div>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin-bottom: 30px;">
                <a href="${appUrl}/manager" 
                   style="display: inline-block; background-color: #3b82f6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                  Naar Dashboard
                </a>
              </div>
              
              <!-- Tips Section -->
              <div style="border-left: 4px solid #3b82f6; padding-left: 20px; margin-bottom: 30px;">
                <h3 style="color: #18181b; font-size: 16px; margin: 0 0 12px 0;">
                  💡 Tips voor een vlotte start
                </h3>
                <ul style="color: #52525b; font-size: 14px; line-height: 1.8; padding-left: 18px; margin: 0;">
                  <li>Houd uw <strong>Chiron API credentials</strong> bij de hand (client ID & secret)</li>
                  <li>Zorg dat chauffeurs de APEX Tracker app installeren op hun smartphone</li>
                  <li>Test de verbinding met een proefrit voordat u live gaat</li>
                  <li>Documenteer nummerplaten en bestuurderspassen voor snelle setup</li>
                </ul>
              </div>
              
              <!-- Trial Info Box -->
              <div style="background-color: #eff6ff; border-radius: 8px; padding: 20px; margin-bottom: 30px;">
                <p style="color: #1e40af; font-size: 14px; margin: 0; line-height: 1.6;">
                  <strong>Uw abonnement</strong><br>
                  Uw abonnement start bij de registratie van uw betaalmethode via Stripe (SEPA of kaart); de eerste periode wordt meteen afgeschreven.
                  Opzegbaar op elk moment; de opzegging gaat in op het einde van de betaalde periode.
                </p>
              </div>
              
              <!-- Support Section -->
              <div style="background-color: #fefce8; border-radius: 8px; padding: 20px; margin-bottom: 30px;">
                <h3 style="color: #854d0e; font-size: 16px; margin: 0 0 10px 0;">
                  🤝 Hulp nodig?
                </h3>
                <p style="color: #854d0e; font-size: 14px; margin: 0; line-height: 1.6;">
                  Ons team staat klaar om u te helpen met de setup. 
                  Stuur ons een bericht via
                  <a href="https://wa.me/32495816007" style="color: #3b82f6; text-decoration: underline;">WhatsApp</a>
                  op <strong>0495 81 60 07</strong>, dan helpen we u zo snel mogelijk.
                </p>
              </div>
              
              <!-- Account Info -->
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 16px; margin-bottom: 30px;">
                <p style="color: #52525b; font-size: 14px; margin: 0; line-height: 1.5;">
                  <strong>Uw account:</strong><br>
                  E-mail: ${email}<br>
                  Bedrijf: ${companyName}
                </p>
              </div>
              
              <!-- Footer -->
              <div style="border-top: 1px solid #e4e4e7; padding-top: 20px; margin-top: 30px;">
                <p style="color: #71717a; font-size: 12px; line-height: 1.5; margin: 0;">
                  U ontvangt deze e-mail omdat u zich heeft geregistreerd bij APEX Tracker. 
                  Heeft u vragen? Bezoek onze <a href="${appUrl}/faq" style="color: #3b82f6;">FAQ</a> 
                  of neem <a href="${appUrl}/contact" style="color: #3b82f6;">contact</a> met ons op.
                </p>
              </div>
              
            </div>
            
            <!-- Email Footer -->
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #a1a1aa; font-size: 12px;">
                © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
              </p>
              <p style="color: #a1a1aa; font-size: 11px; margin-top: 10px;">
                <a href="${appUrl}/privacy" style="color: #a1a1aa;">Privacybeleid</a> · 
                <a href="${appUrl}/terms" style="color: #a1a1aa;">Algemene voorwaarden</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Manager welcome email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, data: emailResponse }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error sending manager welcome email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
