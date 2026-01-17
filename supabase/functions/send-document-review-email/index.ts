import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface DocumentReviewEmailRequest {
  recipientEmail: string;
  recipientName: string;
  documentType: string;
  entityName: string;
  entityType: 'company' | 'driver' | 'vehicle';
  status: 'approved' | 'rejected';
  feedback?: string;
}

const documentTypeLabels: Record<string, string> = {
  exploitatievergunning: 'Exploitatievergunning',
  passport_id: 'Paspoort/ID',
  rijbewijs: 'Rijbewijs',
  bestuurderspas: 'Bestuurderspas',
  keuringsbewijs: 'Keuringsbewijs',
  papieren_wagen: 'Papieren Wagen',
};

const entityTypeLabels: Record<string, string> = {
  company: 'bedrijf',
  driver: 'chauffeur',
  vehicle: 'voertuig',
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      recipientEmail, 
      recipientName, 
      documentType, 
      entityName,
      entityType,
      status, 
      feedback 
    }: DocumentReviewEmailRequest = await req.json();

    const docTypeLabel = documentTypeLabels[documentType] || documentType;
    const entityLabel = entityTypeLabels[entityType] || entityType;
    const isApproved = status === 'approved';
    
    const subject = isApproved 
      ? `✅ Document goedgekeurd: ${docTypeLabel}`
      : `❌ Document afgewezen: ${docTypeLabel}`;

    const statusColor = isApproved ? '#22c55e' : '#ef4444';
    const statusText = isApproved ? 'Goedgekeurd' : 'Afgewezen';
    const statusIcon = isApproved ? '✅' : '❌';

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [recipientEmail],
      subject,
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
              
              <h2 style="color: #18181b; margin-bottom: 20px;">Beste ${recipientName},</h2>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Het document dat u heeft geüpload is beoordeeld door ons team.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0; border-left: 4px solid ${statusColor};">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; font-size: 14px;">Document:</td>
                    <td style="color: #18181b; padding: 8px 0; font-size: 14px; font-weight: 600;">${docTypeLabel}</td>
                  </tr>
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; font-size: 14px;">Voor ${entityLabel}:</td>
                    <td style="color: #18181b; padding: 8px 0; font-size: 14px; font-weight: 600;">${entityName}</td>
                  </tr>
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; font-size: 14px;">Status:</td>
                    <td style="padding: 8px 0;">
                      <span style="background-color: ${statusColor}20; color: ${statusColor}; padding: 4px 12px; border-radius: 4px; font-size: 14px; font-weight: 600;">
                        ${statusIcon} ${statusText}
                      </span>
                    </td>
                  </tr>
                </table>
              </div>
              
              ${!isApproved && feedback ? `
                <div style="background-color: #fef2f2; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <p style="color: #991b1b; margin: 0 0 10px 0; font-weight: 600; font-size: 14px;">Reden voor afwijzing:</p>
                  <p style="color: #7f1d1d; margin: 0; line-height: 1.6; font-size: 14px;">${feedback}</p>
                </div>
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  Gelieve een nieuw document te uploaden via uw APEX Tracker dashboard dat voldoet aan de vereisten.
                </p>
              ` : ''}
              
              ${isApproved ? `
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  Uw document is succesvol geverifieerd en opgeslagen in ons systeem. Geen verdere actie is vereist.
                </p>
              ` : ''}
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://apexritregistratie.lovable.app" 
                   style="display: inline-block; background-color: #18181b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: 600;">
                  Ga naar Dashboard
                </a>
              </div>
              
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

    console.log("Document review email sent successfully:", emailResponse);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-document-review-email function:", error);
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
