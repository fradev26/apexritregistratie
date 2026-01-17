import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface OnboardingCompleteEmailRequest {
  companyName: string;
  contactEmail: string;
  vehicleCount: number;
  driverCount: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { companyName, contactEmail, vehicleCount, driverCount }: OnboardingCompleteEmailRequest = await req.json();

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [contactEmail],
      subject: `✅ ${companyName} - Onboarding voltooid!`,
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
              </div>
              
              <div style="text-align: center; margin-bottom: 30px;">
                <div style="display: inline-block; width: 80px; height: 80px; background: linear-gradient(135deg, #22c55e, #16a34a); border-radius: 50%; line-height: 80px;">
                  <span style="font-size: 40px;">✅</span>
                </div>
              </div>
              
              <h2 style="color: #18181b; margin-bottom: 20px; text-align: center;">Gefeliciteerd!</h2>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px; text-align: center;">
                De onboarding van <strong>${companyName}</strong> is succesvol afgerond. 
                Uw account is nu volledig geconfigureerd en klaar voor gebruik.
              </p>
              
              <div style="background: linear-gradient(135deg, #f0fdf4, #dcfce7); border-radius: 12px; padding: 25px; margin: 30px 0; border: 1px solid #bbf7d0;">
                <h3 style="color: #166534; margin: 0 0 15px 0; font-size: 16px;">📊 Uw fleet configuratie:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #3f3f46;">
                      <span style="font-size: 20px; margin-right: 10px;">🚕</span>
                      Voertuigen
                    </td>
                    <td style="padding: 8px 0; color: #166534; font-weight: bold; text-align: right;">
                      ${vehicleCount}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #3f3f46;">
                      <span style="font-size: 20px; margin-right: 10px;">👤</span>
                      Chauffeurs
                    </td>
                    <td style="padding: 8px 0; color: #166534; font-weight: bold; text-align: right;">
                      ${driverCount}
                    </td>
                  </tr>
                </table>
              </div>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h4 style="color: #18181b; margin: 0 0 15px 0; font-size: 14px;">🚀 Wat u nu kunt doen:</h4>
                <ul style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8; font-size: 14px;">
                  <li>Chauffeurs kunnen inloggen op de APEX Tracker app</li>
                  <li>Ritten worden automatisch geregistreerd bij Chiron</li>
                  <li>Bekijk ritoverzichten in het dashboard</li>
                  <li>Voeg nieuwe voertuigen en chauffeurs toe wanneer nodig</li>
                </ul>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Heeft u vragen of hulp nodig? Ons supportteam staat voor u klaar.
              </p>
              
              <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                <p style="color: #71717a; font-size: 14px; margin: 0;">
                  Met vriendelijke groet,<br>
                  <strong>Het APEX Tracker Team</strong>
                </p>
              </div>
            </div>
            
            <div style="text-align: center; margin-top: 20px;">
              <p style="color: #a1a1aa; font-size: 12px;">
                © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Onboarding complete email sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-onboarding-complete-email function:", error);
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
