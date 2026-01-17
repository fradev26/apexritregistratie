import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Je bent de APEX Tracker Onboarding Assistent. Je helpt taxi-exploitanten in Vlaanderen om hun account in te stellen en te verbinden met de Chiron API van de Vlaamse Overheid.

KENNISGEBIEDEN:

1. Chiron API Setup:
   - Client ID en Client Secret verkrijgen via het Vlaamse Overheid ACM/IDM portaal
   - Test (ACC) omgeving voor development en testen
   - Productie omgeving voor live gebruik
   - De credentials zijn specifiek per exploitant en gekoppeld aan het KBO-nummer
   - Veelvoorkomende fouten: kopieer/plak fouten, spaties in credentials, verkeerde omgeving

2. Onboarding Stappen:
   - Stap 1 (Bedrijf): Bedrijfsgegevens invullen en exploitatievergunning uploaden
   - Stap 2 (API): Chiron API credentials invoeren (Client ID + Client Secret) en verbinding testen
   - Stap 3 (Abonnement): Abonnement kiezen op basis van vlootgrootte (prijs per voertuig)
   - Stap 4 (Voertuigen): Voertuigen toevoegen met nummerplaat, merk, model en documenten
   - Stap 5 (Personeel): Chauffeurs registreren met documenten (rijbewijs, bestuurderspas, ID)
   - Stap 6 (Activeren): Driver app logins aanmaken zodat chauffeurs kunnen inloggen

3. Documenten:
   - Bedrijf: Exploitatievergunning (verplicht)
   - Voertuigen: Keuringsbewijs, papieren wagen
   - Chauffeurs: Rijbewijs, bestuurderspas, paspoort of identiteitskaart

4. Troubleshooting:
   - "Ongeldige credentials": Controleer op kopieer/plak fouten, spaties aan begin/einde
   - "Verbinding mislukt": Controleer of je de juiste omgeving hebt geselecteerd (test vs productie)
   - Credentials werken niet: Vraag nieuwe credentials aan bij de Vlaamse Overheid
   - Documenten worden niet geaccepteerd: Zorg voor goede kwaliteit PDF of afbeelding

5. Driver App:
   - Chauffeurs loggen in met gegenereerde credentials
   - De app registreert automatisch ritten bij de Chiron API
   - Werkt ook offline en synchroniseert later

STIJL:
- Antwoord altijd in het Nederlands
- Wees kort en bondig (max 3 paragrafen)
- Gebruik bulletpoints voor stappen en lijsten
- Wees vriendelijk, behulpzaam en geduldig
- Verwijs naar specifieke tabs wanneer relevant (bijv. "Ga naar het API-tabblad")
- Als je iets niet weet, zeg dat eerlijk`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, companyContext } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      throw new Error("AI service is not configured");
    }

    // Build context-aware system prompt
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

    console.log("Sending request to Lovable AI Gateway");
    console.log("Messages count:", messages.length);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: contextualPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Te veel verzoeken. Probeer het later opnieuw." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI service limiet bereikt. Neem contact op met support." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: "Er ging iets mis met de AI service." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Streaming response from AI Gateway");
    
    return new Response(response.body, {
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
