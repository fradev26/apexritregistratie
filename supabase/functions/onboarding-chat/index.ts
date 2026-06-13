import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
- "Ik heb dringend hulp nodig van het team"

Roep de tool NIET aan voor algemene info-vragen ("wat kost het?", "hoe werkt X?"). Eerst beantwoorden, en pas oproepen wanneer er een duidelijke contact-intent is.

Na een tool-call: bevestig vriendelijk dat het team contact zal opnemen via e-mail. Vermeld taxi@frades.be voor het geval het dringend is. Geef geen telefoonnummer.

KENNISGEBIEDEN: Onboarding (6 stappen: Bedrijf, API, Abonnement, Voertuigen, Personeel, Activeren), Chiron API (test/productie via ACM/IDM portaal), Manager Dashboard (Ritten, Vloot, Instellingen), Driver App (PWA, start/stop ritten, offline), Documenten & Compliance, Abonnementen (Starter/Team/Professional/Enterprise vanaf €39,95/voertuig), Troubleshooting.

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
          user_phone: { type: "string", description: "Telefoonnummer indien gedeeld" },
          user_email: { type: "string", description: "E-mailadres indien gedeeld" },
          summary: { type: "string", description: "Korte samenvatting van de vraag of context (1-3 zinnen)" },
        },
        required: ["reason", "summary"],
      },
    },
  },
];

async function notifyHumanSupport(
  args: Record<string, unknown>,
  companyContext: Record<string, unknown> | undefined,
  recentMessages: Array<{ role: string; content: string }>,
) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const payload = {
      companyId: companyContext?.companyId as string | undefined,
      companyName: companyContext?.companyName as string | undefined,
      kboNumber: companyContext?.kboNumber as string | undefined,
      userName: args.user_name as string | undefined,
      userEmail: args.user_email as string | undefined,
      userPhone: args.user_phone as string | undefined,
      reason: (args.reason as string) ?? "general_help",
      summary: (args.summary as string) ?? "Geen samenvatting",
      transcript: recentMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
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
      const txt = await res.text();
      console.error("send-chat-notification failed:", res.status, txt);
    } else {
      console.log("send-chat-notification ok");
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
    const { messages, companyContext } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("AI service is not configured");
    }

    let contextualPrompt = SYSTEM_PROMPT;
    if (companyContext) {
      contextualPrompt += `\n\nHUIDIGE CONTEXT:
- Bedrijf: ${companyContext.companyName || "Onbekend"}
- KBO-nummer: ${companyContext.kboNumber || "Onbekend"}
- Huidige stap: ${companyContext.currentStep || 1} van 6
- Voltooid: ${companyContext.completedSteps?.join(", ") || "Geen"}
- Chiron API geconfigureerd: ${companyContext.hasChironCredentials ? "Ja" : "Nee"}
- Huidig tabblad: ${companyContext.currentTab || "Onbekend"}`;
    }

    console.log("Sending request to Lovable AI Gateway, messages:", messages.length);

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
      console.error("AI Gateway error:", response.status, errorText);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Te veel verzoeken. Probeer het later opnieuw." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI service limiet bereikt. Neem contact op met support." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ error: "Er ging iets mis met de AI service." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Intercept stream to detect tool calls while passing data through to client
    const upstream = response.body!;
    const reader = upstream.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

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
                console.log("Detected notify_human_support tool-call:", args.reason);
                // Fire-and-forget; don't block stream close
                notifyHumanSupport(args, companyContext, messages).catch((e) =>
                  console.error("notify error:", e)
                );
              } catch (e) {
                console.error("Failed to parse tool args:", e, tc.argsBuf);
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
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Onbekende fout" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
