import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BodySchema = z.object({
  companyName: z.string().min(1),
  companyEmail: z.string().email().optional(),
  firstMessage: z.string().min(1),
});

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { companyName, companyEmail, firstMessage } = parsed.data;

    const emailResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: ["taxi@frades.be"],
      subject: `💬 Nieuw chatgesprek: ${companyName}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #1a1a2e; font-size: 22px; margin: 0;">💬 Nieuw Chatgesprek Gestart</h1>
              </div>
              <div style="background-color: #f0f9ff; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0 0 8px; font-weight: 600; color: #1e40af;">Bedrijf: ${companyName}</p>
                ${companyEmail ? `<p style="margin: 0 0 8px; color: #374151;">E-mail: ${companyEmail}</p>` : ''}
              </div>
              <div style="margin-bottom: 20px;">
                <p style="font-weight: 600; color: #374151; margin-bottom: 8px;">Eerste bericht:</p>
                <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px;">
                  <p style="margin: 0; color: #4b5563; line-height: 1.6;">${firstMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
                </div>
              </div>
              <div style="text-align: center; margin-top: 24px;">
                <a href="https://apextracker.be/admin" style="display: inline-block; background-color: #3b82f6; color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">Bekijk in Admin Dashboard</a>
              </div>
              <p style="text-align: center; color: #9ca3af; font-size: 12px; margin-top: 24px;">
                Dit is een automatische notificatie van APEX Tracker.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Chat notification email sent:", emailResponse);

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending chat notification:", error);
    return new Response(
      JSON.stringify({ error: "Kon notificatie niet verzenden" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
