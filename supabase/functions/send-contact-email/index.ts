import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ContactEmailRequest {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  subject: string;
  message: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { name, email, company, phone, subject, message }: ContactEmailRequest = await req.json();

    // Send notification email to APEX Tracker team
    const notificationResponse = await resend.emails.send({
      from: "APEX Tracker <onboarding@resend.dev>",
      to: ["onboarding@resend.dev"], // Replace with actual support email
      reply_to: email,
      subject: `Nieuw contactformulier: ${subject}`,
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
                <h1 style="color: #18181b; margin: 0; font-size: 28px;">📬 Nieuw Contactformulier</h1>
              </div>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
                <h3 style="color: #18181b; margin: 0 0 15px 0;">Afzender details</h3>
                <p style="color: #3f3f46; margin: 5px 0;"><strong>Naam:</strong> ${name}</p>
                <p style="color: #3f3f46; margin: 5px 0;"><strong>E-mail:</strong> ${email}</p>
                ${company ? `<p style="color: #3f3f46; margin: 5px 0;"><strong>Bedrijf:</strong> ${company}</p>` : ''}
                ${phone ? `<p style="color: #3f3f46; margin: 5px 0;"><strong>Telefoon:</strong> ${phone}</p>` : ''}
              </div>
              
              <div style="margin-bottom: 25px;">
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Onderwerp</h3>
                <p style="color: #3f3f46; background-color: #fef3c7; padding: 10px 15px; border-radius: 6px; margin: 0;">${subject}</p>
              </div>
              
              <div>
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Bericht</h3>
                <p style="color: #3f3f46; line-height: 1.6; background-color: #f4f4f5; padding: 15px; border-radius: 8px; margin: 0; white-space: pre-wrap;">${message}</p>
              </div>
              
              <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                <p style="color: #71717a; font-size: 14px; margin: 0;">
                  Dit bericht is verzonden via het contactformulier op de APEX Tracker website.
                </p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Notification email sent:", notificationResponse);

    // Send confirmation email to the sender
    const confirmationResponse = await resend.emails.send({
      from: "APEX Tracker <onboarding@resend.dev>",
      to: [email],
      subject: "Bedankt voor uw bericht - APEX Tracker",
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
              
              <h2 style="color: #18181b; margin-bottom: 20px;">Beste ${name},</h2>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Bedankt voor uw bericht! Wij hebben uw vraag ontvangen en zullen zo snel mogelijk contact met u opnemen.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Uw bericht:</h3>
                <p style="color: #71717a; font-size: 14px; margin: 5px 0;"><strong>Onderwerp:</strong> ${subject}</p>
                <p style="color: #71717a; font-size: 14px; margin: 5px 0; white-space: pre-wrap;">${message}</p>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Wij streven ernaar om binnen 1-2 werkdagen te reageren.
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

    console.log("Confirmation email sent:", confirmationResponse);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-contact-email function:", error);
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
