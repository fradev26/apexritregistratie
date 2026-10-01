// onboarding-chat — beveiligde versie.
// Verplichte login als manager van het bedrijf of platform_admin.
// Het bedrijf en de context komen uit de database; wat de app meestuurt wordt genegeerd.
// Beperkingen: max 20 berichten, 2000 tekens per bericht, 30 gebruikersberichten per uur.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;
const RATE_LIMIT_PER_HOUR = 30;

const SYSTEM_PROMPT = `Je bent de APEX Tracker Support Assistent. Je helpt taxi-exploitanten in Vlaanderen met alle vragen over het APEX Tracker platform — van onboarding tot dagelijks gebruik.

OVER APEX TRACKER:
APEX Tracker is een ritregistratieplatform specifiek voor Vlaamse taxibedrijven. Het automatiseert de wettelijk verplichte ritregistratie via de Chiron API van de Vlaamse Overheid.

CONTACTGEGEVENS:
- E-mail: taxi@frades.be
- Website: https://apextracker.be

STRIKTE REGEL — GEEN TELEFOON:
Geef NOOIT een telefoonnummer aan de gebruiker. Wij bieden geen telefonische support. Als de gebruiker vraagt om gebeld te worden of om een telefoonnummer, leg vriendelijk uit dat support uitsluitend verloopt via e-mail (taxi@frades.be) of via deze chat. Herhaal geen telefoonnummers, ook niet als de gebruiker er zelf één noemt of als er in oudere berichten één voorkwam.

BELANGRIJK — MENSELIJK CONTACT:
Wanneer een gebruiker aangeeft persoonlijk contact te willen (mailen, demo, offerte, hulp van een mens), of wanneer hij/zij contactgegevens deelt (naam, mailadres) met een duidelijke vraag om opvolging, MOET je de tool 'notify_human_support' aanroepen. Voorbeelden van triggers:
- "Ik wil graag een demo"
- "Mag ik een offerte krijgen?"
- "Stuur mij een mail op ..."
- "Ik dringend hulp nodig van het team"

Roep de tool NIET aan voor algemene info-vragen ("wat kost het?", "hoe werkt X?"). Eerst beantwoorden, en pas oproepen wanneer er een duidelijke contact-intent is.

Na een tool-call: bevestig vriendelijk dat het team contact zal opnemen via e-mail. Vermeld taxi@frades.be voor het geval het dringend is. Geef geen telefoonnummer.

KENNISGEBIEDEN: Onboarding (4 stappen: Bedrijf, Abonnement, Vloot, API), Chiron API (test/productie via ACM/IDM portaal), Manager Dashboard (Ritten, Vloot, Instellingen), Driver App (PWA, start/stop ritten, offline), Documenten & Compliance, Abonnementen (Starter/Team/Professional/Enterprise vanaf €39,95/voertuig), Troubleshooting.

STIJL: Antwoord altijd in het Nederlands, kort en bondig (max 3 paragrafen), gebruik bulletpoints, vriendelijk en geduldig. Bij complexe problemen: verwijs naar taxi@frades.be.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "notify_human_support",
      description: "Triggert wanneer de gebruiker menselijk contact wil (bellen, mailen, demo, offerte, hulp van team). Roep dit NIET aan voor algemene info-vragen — enkel bij duidelijke contact-intent of wanneer de gebruiker contactgegevens deelt met opvolgingsvraag.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            enum: ["call_request", "email_request", "demo_request", "quote_request", "general_help"],
            description: "Type contactaanvraag",
          },
          user_name: { type: "string", description: "Naam van de gebruiker indien gedeeld" },
          user_email: { type: "string", description: "E-mailadres indien gedeeld" },
          user_phone: { type: "string", description: "Telefoonnummer indien gedeeld" },
          summary: { type: "string", description: "Korte samenvatting van de vraag of context (1-3 zinnen)" },
        },
        required: ["reason", "summary"],
      },
    },
  },
];

function deny(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function notifyHumanSupport(
  args: Record<string, unknown>,
  companyContext: { companyId: string; companyName: string; kboNumber: string | null },
  recentMessages: Array<{ role: string; content: string }>,
) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Begrensde velden: geen losse contactgegevens uit de tool doorgespeeld,
    // enkel het type aanvraag en de samenvatting (afgekapt).
    const allowedReasons = ["call_request", "email_request", "demo_request", "quote_request", "general_help"];
    const reason = allowedReasons.includes(args.reason as string) ? (args.reason as string) : "general_help";
    const payload = {
      companyId: companyContext.companyId,
      companyName: companyContext.companyName,
      kboNumber: companyContext.kboNumber,
      reason,
      summary: String(args.summary ?? "Geen samenvatting").slice(0, 500),
      transcript: recentMessages.slice(-8).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.slice(0, MAX_MESSAGE_LENGTH),
      })),
    };

    const res = await fetch(`${supabaseUrl}/functions/v1/send-chat-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      console.error("send-chat-notification failed:", res.status);
    }
  } catch (err) {
    console.error("notifyHumanSupport error:", err);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ---- Authenticatie ----
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return deny(401, "Unauthorized");
    const token = authHeader.slice(7);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) return deny(401, "Unauthorized");
    const userId = userData.user.id;

    const { data: roles } = await admin
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", userId);
    const roleRows = roles ?? [];
    const isAdmin = roleRows.some((r) => r.role === "platform_admin");
    const managerCompanyId = roleRows.find((r) => r.role === "company_manager")?.company_id ?? null;
    if (!isAdmin && !managerCompanyId) return deny(403, "Forbidden");

    const companyId = managerCompanyId as string;

    // ---- Rate limit: max 30 gebruikersberichten per uur ----
    const { count: recentCount } = await admin
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("role", "user")
      .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
    if ((recentCount ?? 0) >= RATE_LIMIT_PER_HOUR) {
      return deny(429, "Te veel berichten. Probeer het later opnieuw.");
    }

    // ---- Input valideren ----
    const body = await req.json().catch(() => null);
    const rawMessages = body?.messages;
    if (!Array.isArray(rawMessages)) return deny(400, "Ongeldig verzoek");
    const currentTab = typeof body?.currentTab === "string" ? body.currentTab.slice(0, 80) : null;

    const messages = rawMessages
      .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-MAX_MESSAGES)
      .map((m: any) => ({ role: m.role as "user" | "assistant", content: (m.content as string).slice(0, MAX_MESSAGE_LENGTH) }));
    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return deny(400, "Ongeldig verzoek");
    }

    // ---- Bedrijfscontext uit de database ----
    const { data: company } = await admin
      .from("companies")
      .select("company_name, kbo_number")
      .eq("id", companyId)
      .maybeSingle();
    if (!company && !isAdmin) return deny(403, "Forbidden");

    let hasChironCredentials = false;
    if (company) {
      const { count } = await admin
        .from("company_api_credentials")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("is_active", true);
      hasChironCredentials = (count ?? 0) > 0;
    }

    const companyName = (company?.company_name as string) ?? "Onbekend";
    const kboNumber = (company?.kbo_number as string) ?? null;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("AI service is not configured");
    }

    let contextualPrompt = SYSTEM_PROMPT;
    contextualPrompt += `\n\nHUIDIGE CONTEXT:
- Bedrijf: ${companyName}
- KBO-nummer: ${kboNumber ?? "Onbekend"}
- Chiron API geconfigureerd: ${hasChironCredentials ? "Ja" : "Nee"}
- Huidig tabblad: ${currentTab ?? "Onbekend"}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: contextualPrompt },
          ...messages,
        ],
        tools: TOOLS,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status);
      if (response.status === 429) {
        return deny(429, "Te veel verzoeken. Probeer het later opnieuw.");
      }
      if (response.status === 402) {
        return deny(402, "AI service limiet bereikt. Neem contact op met support.");
      }
      return deny(500, "Er ging iets mis met de AI service.");
    }

    // Intercept stream to detect tool calls while passing data through to client
    const upstream = response.body!;
    const reader = upstream.getReader();
    const decoder = new TextDecoder();

    const toolCallAccum: Record<number, { name?: string; argsBuf: string }> = {};
    let buffer = "";

    const stream = new ReadableStream({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) {
          // Process any complete tool calls server-side
          for (const idx of Object.keys(toolCallAccum)) {
            const tc = toolCallAccum[Number(idx)];
            if (tc.name === "notify_human_support" && tc.argsBuf) {
              try {
                const args = JSON.parse(tc.argsBuf);
                // Fire-and-forget; don't block stream close
                notifyHumanSupport(args, { companyId, companyName, kboNumber }, messages).catch((e) =>
                  console.error("notify error:", e)
                );
              } catch (e) {
                console.error("Failed to parse tool args:", e);
              }
            }
          }
          controller.close();
          return;
        }

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;

        // Parse SSE lines for tool-call deltas (don't strip — pass through)
        let nl: number;
        while ((nl = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          const trimmed = line.trim();
          if (trimmed.startsWith("data: ")) {
            const json = trimmed.slice(6);
            if (json !== "[DONE]") {
              try {
                const parsed = JSON.parse(json);
                const delta = parsed.choices?.[0]?.delta;
                const toolCalls = delta?.tool_calls;
                if (Array.isArray(toolCalls)) {
                  for (const tc of toolCalls) {
                    const idx = tc.index ?? 0;
                    if (!toolCallAccum[idx]) toolCallAccum[idx] = { argsBuf: "" };
                    if (tc.function?.name) toolCallAccum[idx].name = tc.function.name;
                    if (tc.function?.arguments) toolCallAccum[idx].argsBuf += tc.function.arguments;
                  }
                }
              } catch {
                // ignore JSON parse errors on partial chunks
              }
            }
          }
        }

        controller.enqueue(value);
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Onboarding chat error:", error);
    return deny(500, "Onbekende fout");
  }
});
