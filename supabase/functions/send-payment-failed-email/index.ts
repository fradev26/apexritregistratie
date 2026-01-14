import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface PaymentFailedEmailRequest {
  companyName: string;
  email: string;
  amount: number;
  currency: string;
  invoiceUrl?: string;
  attemptCount?: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      companyName, 
      email, 
      amount, 
      currency,
      invoiceUrl,
      attemptCount = 1
    }: PaymentFailedEmailRequest = await req.json();

    const formattedAmount = new Intl.NumberFormat('nl-BE', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);

    const urgencyMessage = attemptCount >= 3 
      ? `<p style="color: #dc2626; font-weight: bold; font-size: 16px;">
          ⚠️ Dit is poging ${attemptCount}. Uw abonnement kan binnenkort worden opgeschort als de betaling niet slaagt.
        </p>`
      : '';

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <billing@resend.dev>",
      to: [email],
      subject: `⚠️ Betalingsprobleem - Actie vereist voor ${companyName}`,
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
              
              <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 16px; margin-bottom: 25px; border-radius: 4px;">
                <h2 style="color: #dc2626; margin: 0 0 8px 0; font-size: 18px;">⚠️ Betalingsprobleem</h2>
                <p style="color: #7f1d1d; margin: 0; font-size: 14px;">
                  We konden uw laatste betaling niet verwerken.
                </p>
              </div>

              ${urgencyMessage}
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Beste klant van <strong>${companyName}</strong>,
              </p>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                We hebben geprobeerd een betaling van <strong>${formattedAmount}</strong> te incasseren voor uw APEX Tracker abonnement, maar dit is helaas niet gelukt.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #18181b; margin: 0 0 15px 0; font-size: 16px;">Mogelijke oorzaken:</h3>
                <ul style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8;">
                  <li>Onvoldoende saldo op uw rekening</li>
                  <li>Verlopen of geblokkeerde betaalkaart</li>
                  <li>Betalingslimiet bereikt</li>
                  <li>Technische problemen bij uw bank</li>
                </ul>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                <strong>Wat kunt u doen?</strong>
              </p>
              
              <ol style="color: #3f3f46; line-height: 1.8; font-size: 16px;">
                <li>Controleer of uw betaalmethode up-to-date is</li>
                <li>Zorg voor voldoende saldo</li>
                <li>Werk uw betalingsgegevens bij via uw account</li>
              </ol>

              ${invoiceUrl ? `
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${invoiceUrl}" 
                     style="display: inline-block; background-color: #dc2626; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
                    Betaal Nu
                  </a>
                </div>
              ` : ''}
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Heeft u vragen of hulp nodig? Neem gerust contact met ons op.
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

    console.log("Payment failed email sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-payment-failed-email function:", error);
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
