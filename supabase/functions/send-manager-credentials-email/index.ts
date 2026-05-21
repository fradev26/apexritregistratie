import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ManagerCredentialsEmailRequest {
  email: string;
  contactName: string;
  companyName: string;
  resetLink?: string; // Direct password reset link from Supabase Admin API
  checkoutUrl?: string; // Optional Stripe checkout URL (admin-driven onboarding)
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, contactName, companyName, resetLink, checkoutUrl }: ManagerCredentialsEmailRequest = await req.json();

    if (!email || !contactName || !companyName) {
      return new Response(
        JSON.stringify({ error: "Alle velden zijn verplicht" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const appUrl = "https://apextracker.be";
    
    // Use direct reset link if provided, otherwise fallback to forgot-password page
    const passwordSetupUrl = resetLink || `${appUrl}/forgot-password?email=${encodeURIComponent(email)}`;
    const hasDirectLink = !!resetLink;

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [email],
      subject: "Uw APEX Tracker Manager Account is Aangemaakt",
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
                <h1 style="color: #3b82f6; margin: 0; font-size: 28px;">APEX Tracker</h1>
              </div>
              
              <!-- Welcome Message -->
              <h2 style="color: #18181b; margin-bottom: 20px; font-size: 24px;">
                Welkom bij APEX Tracker, ${contactName}!
              </h2>
              
              <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                Goed nieuws! Uw registratie voor <strong>${companyName}</strong> is goedgekeurd en uw manager account is aangemaakt.
              </p>
              
              <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 30px;">
                ${hasDirectLink 
                  ? 'Klik op de onderstaande knop om direct uw wachtwoord in te stellen:'
                  : 'Om aan de slag te gaan, dient u eerst een wachtwoord in te stellen voor uw account. Klik op de onderstaande knop om een wachtwoord reset link aan te vragen:'
                }
              </p>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin-bottom: 30px;">
                <a href="${passwordSetupUrl}" 
                   style="display: inline-block; background-color: #3b82f6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                  Wachtwoord Instellen
                </a>
              </div>
              
              <p style="color: #52525b; font-size: 14px; line-height: 1.6; margin-bottom: 20px;">
                Na het instellen van uw wachtwoord kunt u inloggen op het manager dashboard:
              </p>
              
              <!-- Secondary Link -->
              <div style="text-align: center; margin-bottom: 30px;">
                <a href="${appUrl}/manager" 
                   style="color: #3b82f6; text-decoration: underline; font-size: 14px;">
                  ${appUrl}/manager
                </a>
              </div>
              
              <!-- Info Box -->
              <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 4px; margin-bottom: 30px;">
                <p style="color: #1e40af; font-size: 14px; margin: 0; line-height: 1.5;">
                  <strong>Uw inloggegevens:</strong><br>
                  E-mailadres: ${email}
                </p>
              </div>

              ${checkoutUrl ? `
              <!-- Stripe Checkout CTA -->
              <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 4px; margin-bottom: 20px;">
                <p style="color: #92400e; font-size: 14px; margin: 0 0 12px 0; line-height: 1.5;">
                  <strong>Activeer uw abonnement:</strong><br>
                  Om uw account te activeren, rond uw abonnement af via Stripe (7 dagen gratis proefperiode).
                </p>
                <div style="text-align: center;">
                  <a href="${checkoutUrl}" style="display: inline-block; background-color: #f59e0b; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px;">
                    Abonnement activeren
                  </a>
                </div>
              </div>
              ` : ''}
              
              
              <!-- Next Steps -->
              <h3 style="color: #18181b; font-size: 18px; margin-bottom: 15px;">Volgende stappen:</h3>
              <ol style="color: #52525b; font-size: 14px; line-height: 1.8; padding-left: 20px; margin-bottom: 30px;">
                <li>Stel uw wachtwoord in via de link hierboven</li>
                <li>Log in op het manager dashboard</li>
                <li>Voltooi de onboarding wizard</li>
                <li>Voeg uw voertuigen en chauffeurs toe</li>
                <li>Koppel uw Chiron API credentials</li>
              </ol>
              
              <!-- Footer -->
              <div style="border-top: 1px solid #e4e4e7; padding-top: 20px; margin-top: 30px;">
                <p style="color: #71717a; font-size: 12px; line-height: 1.5; margin: 0;">
                  ${hasDirectLink 
                    ? 'Deze link is 24 uur geldig. Na het instellen van uw wachtwoord kunt u inloggen op het manager dashboard.'
                    : 'Klik op de knop hierboven om een wachtwoord reset link aan te vragen. U ontvangt dan een e-mail met verdere instructies.'
                  }
                </p>
                <p style="color: #71717a; font-size: 12px; line-height: 1.5; margin-top: 15px;">
                  Heeft u vragen? Neem contact met ons op via onze <a href="${appUrl}/contact" style="color: #3b82f6;">contactpagina</a>.
                </p>
              </div>
              
            </div>
            
            <!-- Email Footer -->
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #a1a1aa; font-size: 12px;">
                © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Manager credentials email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, data: emailResponse }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("Error sending manager credentials email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
