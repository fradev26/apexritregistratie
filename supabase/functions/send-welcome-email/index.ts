import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  companyName: string;
  contactName: string;
  email: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { companyName, contactName, email }: WelcomeEmailRequest = await req.json();

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [email],
      subject: `Welkom bij APEX Tracker, ${companyName}!`,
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
              
              <h2 style="color: #18181b; margin-bottom: 20px;">Beste ${contactName},</h2>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Bedankt voor uw registratie bij APEX Tracker! We zijn verheugd om <strong>${companyName}</strong> te verwelkomen als nieuwe klant.
              </p>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Ons team zal zo snel mogelijk contact met u opnemen om het onboarding-proces te starten. In de tussentijd kunt u alvast de volgende stappen verwachten:
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <ol style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8;">
                  <li>Validatie van uw bedrijfsgegevens</li>
                  <li>Configuratie van uw APEX Tracker account</li>
                  <li>Ontvangst van uw inloggegevens</li>
                  <li>Training en ondersteuning bij de eerste stappen</li>
                </ol>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Heeft u in de tussentijd vragen? Aarzel niet om contact met ons op te nemen.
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

    console.log("Welcome email sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-welcome-email function:", error);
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
