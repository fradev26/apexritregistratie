import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ResendCredentialsEmailRequest {
  email: string;
  driverName: string;
  companyName: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, driverName, companyName }: ResendCredentialsEmailRequest = await req.json();

    if (!email || !driverName || !companyName) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing required fields: email, driverName, companyName" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`[RESEND-DRIVER-CREDENTIALS] Resending credentials email to ${email} for driver ${driverName}`);

    const resetPasswordUrl = `https://apextracker.be/forgot-password?email=${encodeURIComponent(email)}&return=/driver`;
    const driverAppUrl = "https://apextracker.be/driver";

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [email],
      subject: `APEX Tracker - Inloggegevens voor ${companyName}`,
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
          
          <h1 style="color: #1a1a2e; font-size: 24px; margin-bottom: 20px;">Hallo ${driverName}!</h1>
          
          <p style="margin-bottom: 20px;">
            Uw werkgever <strong>${companyName}</strong> heeft uw inloggegevens opnieuw verzonden voor APEX Tracker.
          </p>
          
          <div style="background-color: #f8f9fa; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
            <h2 style="color: #1a1a2e; font-size: 18px; margin-top: 0; margin-bottom: 15px;">Uw inloggegevens</h2>
            <p style="margin: 8px 0;"><strong>Email:</strong> ${email}</p>
            <p style="margin: 8px 0; color: #6c757d;">Uw wachtwoord is niet gewijzigd. Als u uw wachtwoord bent vergeten, klik dan op de knop hieronder.</p>
          </div>
          
          <div style="text-align: center; margin-bottom: 15px;">
            <a href="${driverAppUrl}" 
               style="display: inline-block; background-color: #0ea5e9; color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px;">
              Naar de Driver App
            </a>
          </div>
          
          <div style="text-align: center; margin-bottom: 25px;">
            <a href="${resetPasswordUrl}" 
               style="display: inline-block; background-color: transparent; color: #0ea5e9; text-decoration: underline; padding: 10px 20px; font-size: 14px;">
              Wachtwoord vergeten? Klik hier om te resetten
            </a>
          </div>
          
          <h3 style="color: #1a1a2e; font-size: 16px; margin-bottom: 15px;">Hoe werkt de Driver App?</h3>
          <ol style="padding-left: 20px; margin-bottom: 25px;">
            <li style="margin-bottom: 8px;">Log in met uw email en wachtwoord</li>
            <li style="margin-bottom: 8px;">Selecteer uw voertuig voor vandaag</li>
            <li style="margin-bottom: 8px;">Start een rit wanneer u begint</li>
            <li style="margin-bottom: 8px;">Stop de rit wanneer u klaar bent</li>
            <li style="margin-bottom: 8px;">De rit wordt automatisch doorgestuurd naar Chiron</li>
          </ol>
          
          <hr style="border: none; border-top: 1px solid #e9ecef; margin: 30px 0;">
          
          <p style="font-size: 13px; color: #6c757d; text-align: center;">
            Als u vragen heeft, neem dan contact op met uw werkgever of stuur een email naar 
            <a href="mailto:support@apextracker.be" style="color: #0ea5e9;">support@apextracker.be</a>.
          </p>
          
          <p style="font-size: 12px; color: #adb5bd; text-align: center; margin-top: 20px;">
            © ${new Date().getFullYear()} APEX Tracker - Ritregistratie voor Vlaamse taxi-exploitanten
          </p>
        </body>
        </html>
      `,
    });

    console.log("[RESEND-DRIVER-CREDENTIALS] Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("[RESEND-DRIVER-CREDENTIALS] Error sending email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
