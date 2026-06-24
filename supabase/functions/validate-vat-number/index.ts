// validate-vat-number — VIES SOAP-call om EU BTW-nummer te valideren.
// Returns { valid: boolean, name?: string, address?: string }
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const VIES_URL = "https://ec.europa.eu/taxation_customs/vies/services/checkVatService";

function parseVat(input: string): { country: string; number: string } | null {
  const clean = input.replace(/[\s.\-]/g, "").toUpperCase();
  const m = clean.match(/^([A-Z]{2})([0-9A-Z]+)$/);
  if (!m) return null;
  return { country: m[1], number: m[2] };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Vereist authenticated user
    const auth = req.headers.get("Authorization");
    if (!auth) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const { data: { user } } = await sb.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const vat = String(body?.vat_number ?? "").trim();
    const parsed = parseVat(vat);
    if (!parsed) {
      return new Response(JSON.stringify({ valid: false, error: "invalid_format" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const soap = `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns1="urn:ec.europa.eu:taxud:vies:services:checkVat:types">
  <soap:Body>
    <tns1:checkVat>
      <tns1:countryCode>${parsed.country}</tns1:countryCode>
      <tns1:vatNumber>${parsed.number}</tns1:vatNumber>
    </tns1:checkVat>
  </soap:Body>
</soap:Envelope>`;

    const res = await fetch(VIES_URL, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: "" },
      body: soap,
    });
    const xml = await res.text();
    const valid = /<valid>true<\/valid>/.test(xml);
    const name = xml.match(/<name>([^<]*)<\/name>/)?.[1]?.trim() || null;
    const address = xml.match(/<address>([^<]*)<\/address>/)?.[1]?.trim() || null;

    return new Response(JSON.stringify({ valid, name, address, country: parsed.country, number: parsed.number }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
