import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser, getRoles } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Enkel rollen sales en platform_admin (JWT + rolcontrole)
    const auth = await requireUser(req, supabaseAdmin, corsHeaders);
    if (auth instanceof Response) return auth;
    const roles = await getRoles(supabaseAdmin, auth.userId);
    if (!roles.some((r) => r.role === "sales" || r.role === "platform_admin")) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get top 50 active leads
    const { data: leads } = await supabaseAdmin
      .from("pipeline_leads")
      .select("*")
      .not("status", "in", "(won,lost)")
      .order("score", { ascending: false })
      .limit(50);

    // Get last 100 activities
    const { data: activities } = await supabaseAdmin
      .from("lead_activities")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = `Je bent een sales assistent voor een CRM-systeem. Analyseer de pipeline data en geef 3-5 concrete, actiegerichte tips in het Nederlands. Focus op:
- Leads met hoge scores die follow-up nodig hebben
- Overdue follow-ups
- Kansen om deals te sluiten
- Patronen in de pipeline`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Pipeline leads (${leads?.length || 0}):\n${JSON.stringify(leads?.slice(0, 20))}\n\nRecente activiteiten (${activities?.length || 0}):\n${JSON.stringify(activities?.slice(0, 20))}` },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "sales_tips",
              description: "Return 3-5 actionable sales tips",
              parameters: {
                type: "object",
                properties: {
                  tips: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        priority: { type: "string", enum: ["high", "medium", "low"] },
                        title: { type: "string" },
                        description: { type: "string" },
                        action_type: { type: "string", enum: ["call", "email", "demo", "follow_up", "proposal"] },
                      },
                      required: ["priority", "title", "description", "action_type"],
                    },
                  },
                },
                required: ["tips"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "sales_tips" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit bereikt, probeer later opnieuw." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Credits op, voeg tegoed toe." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await response.json();
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    let tips = [];

    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        tips = parsed.tips || [];
      } catch {
        tips = [];
      }
    }

    return new Response(JSON.stringify({ tips }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("sales-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
