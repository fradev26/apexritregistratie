import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Rate limiting: Track submissions per IP
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 5; // Max 5 submissions
const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1 hour in milliseconds

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  // Clean up expired entries periodically
  if (rateLimitMap.size > 1000) {
    for (const [key, value] of rateLimitMap.entries()) {
      if (now > value.resetTime) {
        rateLimitMap.delete(key);
      }
    }
  }

  if (!record || now > record.resetTime) {
    // New window
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1, resetIn: RATE_LIMIT_WINDOW };
  }

  if (record.count >= RATE_LIMIT_MAX) {
    return { 
      allowed: false, 
      remaining: 0, 
      resetIn: record.resetTime - now 
    };
  }

  record.count++;
  return { 
    allowed: true, 
    remaining: RATE_LIMIT_MAX - record.count, 
    resetIn: record.resetTime - now 
  };
}

// Server-side validation schema
const contactSchema = z.object({
  name: z.string()
    .trim()
    .min(2, "Naam moet minimaal 2 karakters bevatten")
    .max(100, "Naam mag maximaal 100 karakters bevatten"),
  email: z.string()
    .trim()
    .email("Ongeldig e-mailadres")
    .max(255, "E-mail mag maximaal 255 karakters bevatten"),
  company: z.string()
    .trim()
    .max(100, "Bedrijfsnaam mag maximaal 100 karakters bevatten")
    .optional()
    .nullable(),
  phone: z.string()
    .trim()
    .max(20, "Telefoonnummer mag maximaal 20 karakters bevatten")
    .regex(/^[+\d\s()-]*$/, "Ongeldig telefoonnummer formaat")
    .optional()
    .nullable(),
  subject: z.string()
    .trim()
    .min(1, "Onderwerp is verplicht")
    .max(200, "Onderwerp mag maximaal 200 karakters bevatten"),
  message: z.string()
    .trim()
    .min(10, "Bericht moet minimaal 10 karakters bevatten")
    .max(5000, "Bericht mag maximaal 5000 karakters bevatten"),
});

// Sanitize HTML to prevent XSS in email content
function sanitizeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Extract IP for rate limiting
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() 
      || req.headers.get("cf-connecting-ip") 
      || req.headers.get("x-real-ip") 
      || "unknown";

    // Check rate limit
    const rateLimit = checkRateLimit(clientIp);
    
    if (!rateLimit.allowed) {
      console.warn(`[send-contact-email] Rate limit exceeded for IP: ${clientIp}`);
      const resetMinutes = Math.ceil(rateLimit.resetIn / 60000);
      return new Response(
        JSON.stringify({ 
          error: `Te veel verzoeken. Probeer het over ${resetMinutes} minuten opnieuw.`,
          retryAfter: Math.ceil(rateLimit.resetIn / 1000)
        }),
        {
          status: 429,
          headers: { 
            "Content-Type": "application/json",
            "Retry-After": String(Math.ceil(rateLimit.resetIn / 1000)),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(rateLimit.resetIn / 1000)),
            ...corsHeaders 
          },
        }
      );
    }

    // Parse and validate input
    const rawBody = await req.json();
    const parseResult = contactSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      console.error("[send-contact-email] Validation failed:", parseResult.error.issues);
      return new Response(
        JSON.stringify({ 
          error: "Ongeldige invoer", 
          details: parseResult.error.issues.map(i => ({
            field: i.path.join('.'),
            message: i.message
          }))
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const { name, email, company, phone, subject, message } = parseResult.data;

    // Sanitize all user inputs for HTML email content
    const safeName = sanitizeHtml(name);
    const safeEmail = sanitizeHtml(email);
    const safeCompany = company ? sanitizeHtml(company) : null;
    const safePhone = phone ? sanitizeHtml(phone) : null;
    const safeSubject = sanitizeHtml(subject);
    const safeMessage = sanitizeHtml(message);

    // Send notification email to APEX Tracker team
    const notificationResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: ["noreply@apextracker.be"],
      reply_to: email,
      subject: `Nieuw contactformulier: ${safeSubject}`,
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
                <p style="color: #3f3f46; margin: 5px 0;"><strong>Naam:</strong> ${safeName}</p>
                <p style="color: #3f3f46; margin: 5px 0;"><strong>E-mail:</strong> ${safeEmail}</p>
                ${safeCompany ? `<p style="color: #3f3f46; margin: 5px 0;"><strong>Bedrijf:</strong> ${safeCompany}</p>` : ''}
                ${safePhone ? `<p style="color: #3f3f46; margin: 5px 0;"><strong>Telefoon:</strong> ${safePhone}</p>` : ''}
              </div>
              
              <div style="margin-bottom: 25px;">
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Onderwerp</h3>
                <p style="color: #3f3f46; background-color: #fef3c7; padding: 10px 15px; border-radius: 6px; margin: 0;">${safeSubject}</p>
              </div>
              
              <div>
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Bericht</h3>
                <p style="color: #3f3f46; line-height: 1.6; background-color: #f4f4f5; padding: 15px; border-radius: 8px; margin: 0; white-space: pre-wrap;">${safeMessage}</p>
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

    console.log("[send-contact-email] Notification email sent successfully");

    // Send confirmation email to the sender
    const confirmationResponse = await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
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
              
              <h2 style="color: #18181b; margin-bottom: 20px;">Beste ${safeName},</h2>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Bedankt voor uw bericht! Wij hebben uw vraag ontvangen en zullen zo snel mogelijk contact met u opnemen.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #18181b; margin: 0 0 10px 0;">Uw bericht:</h3>
                <p style="color: #71717a; font-size: 14px; margin: 5px 0;"><strong>Onderwerp:</strong> ${safeSubject}</p>
                <p style="color: #71717a; font-size: 14px; margin: 5px 0; white-space: pre-wrap;">${safeMessage}</p>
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

    console.log("[send-contact-email] Confirmation email sent successfully");

    return new Response(JSON.stringify({ 
      success: true,
      rateLimitRemaining: rateLimit.remaining
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "X-RateLimit-Remaining": String(rateLimit.remaining),
        ...corsHeaders,
      },
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[send-contact-email] Error:", errorMessage);
    return new Response(
      JSON.stringify({ error: "Er is een fout opgetreden bij het verzenden van uw bericht" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);