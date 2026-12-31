/**
 * public-maps-proxy
 *
 * Publieke (geen JWT) Mapbox proxy voor de embeddable booking snippet.
 * Vereist een geldige `slug` in elke body en valideert tegen
 * `get_public_booking_config` (tenant moet bestaan + booking_enabled).
 *
 * Body shapes (identiek aan maps-proxy, met extra `slug`):
 *   { slug, op: "autocomplete", q, sessionToken, proximity? }
 *   { slug, op: "retrieve", id, sessionToken }
 *   { slug, op: "reverse", lng, lat }
 *   { slug, op: "directions", origin: [lng,lat], dest: [lng,lat] }
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { z } from "https://esm.sh/zod@3.23.8";
import { MAPS_COUNTRY_PARAM } from "../_shared/mapsCountries.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAPBOX_TOKEN = Deno.env.get("MAPBOX_TOKEN");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;
const Coord = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const Slug = z.string().regex(SLUG_RE);

const BodySchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("autocomplete"),
    slug: Slug,
    q: z.string().min(1).max(200),
    sessionToken: z.string().min(8).max(64),
    proximity: Coord.optional(),
  }),
  z.object({
    op: z.literal("retrieve"),
    slug: Slug,
    id: z.string().min(1).max(200),
    sessionToken: z.string().min(8).max(64),
  }),
  z.object({
    op: z.literal("reverse"),
    slug: Slug,
    lng: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
  }),
  z.object({
    op: z.literal("directions"),
    slug: Slug,
    origin: Coord,
    dest: Coord,
  }),
]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Korte in-memory cache voor slug → enabled (60s)
const slugCache = new Map<string, { enabled: boolean; expires: number }>();
const SLUG_TTL_MS = 60_000;

async function isSlugEnabled(slug: string): Promise<boolean> {
  const now = Date.now();
  const cached = slugCache.get(slug);
  if (cached && cached.expires > now) return cached.enabled;

  const { data, error } = await supabase.rpc("get_public_booking_config", { _slug: slug });
  if (error) {
    console.error("[public-maps-proxy] slug lookup", error.message);
    return false;
  }
  const enabled = !!(data && (data as { enabled?: boolean }).enabled);
  slugCache.set(slug, { enabled, expires: now + SLUG_TTL_MS });
  return enabled;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (!MAPBOX_TOKEN) {
    console.error("[public-maps-proxy] MAPBOX_TOKEN missing");
    return json({ error: "Mapbox not configured" }, 500);
  }

  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "Invalid body", details: parsed.error.flatten() }, 400);
  }

  const { slug } = parsed.data;
  const ok = await isSlugEnabled(slug);
  if (!ok) return json({ error: "booking_disabled_or_unknown" }, 403);

  try {
    const op = parsed.data.op;

    if (op === "autocomplete") {
      const { q, sessionToken, proximity } = parsed.data;
      const u = new URL("https://api.mapbox.com/search/searchbox/v1/suggest");
      u.searchParams.set("q", q);
      u.searchParams.set("access_token", MAPBOX_TOKEN);
      u.searchParams.set("session_token", sessionToken);
      u.searchParams.set("language", "nl");
      u.searchParams.set("country", MAPS_COUNTRY_PARAM);
      u.searchParams.set("limit", "6");
      if (proximity) u.searchParams.set("proximity", `${proximity[0]},${proximity[1]}`);
      const r = await fetch(u);
      if (!r.ok) {
        console.error("[public-maps-proxy] mapbox suggest", r.status);
        return json({ error: "Upstream error", status: r.status }, 502);
      }
      const data = await r.json();
      const suggestions = (data.suggestions ?? []).map((s: any) => ({
        id: s.mapbox_id,
        label: s.name as string,
        address: [s.name, s.place_formatted].filter(Boolean).join(", "),
        place_type: s.feature_type as string,
      }));
      return json({ suggestions });
    }

    if (op === "retrieve") {
      const { id, sessionToken } = parsed.data;
      const u = new URL(`https://api.mapbox.com/search/searchbox/v1/retrieve/${encodeURIComponent(id)}`);
      u.searchParams.set("access_token", MAPBOX_TOKEN);
      u.searchParams.set("session_token", sessionToken);
      const r = await fetch(u);
      if (!r.ok) {
        console.error("[public-maps-proxy] mapbox retrieve", r.status);
        return json({ error: "Upstream error", status: r.status }, 502);
      }
      const data = await r.json();
      const f = data.features?.[0];
      if (!f) return json({ error: "Not found" }, 404);
      const [lng, lat] = f.geometry.coordinates;
      const address =
        [f.properties?.name, f.properties?.place_formatted].filter(Boolean).join(", ") ||
        f.properties?.full_address ||
        f.properties?.name || "";
      return json({ address, lng, lat });
    }

    if (op === "reverse") {
      const { lng, lat } = parsed.data;
      const u = new URL(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`,
      );
      u.searchParams.set("access_token", MAPBOX_TOKEN);
      u.searchParams.set("language", "nl");
      u.searchParams.set("limit", "1");
      const r = await fetch(u);
      if (!r.ok) {
        console.error("[public-maps-proxy] mapbox reverse", r.status);
        return json({ error: "Upstream error", status: r.status }, 502);
      }
      const data = await r.json();
      const f = data.features?.[0];
      if (!f) return json({ error: "Not found" }, 404);
      const [rlng, rlat] = f.center;
      return json({ address: f.place_name as string, lng: rlng, lat: rlat });
    }

    // directions
    const { origin, dest } = parsed.data;
    const coords = `${origin[0]},${origin[1]};${dest[0]},${dest[1]}`;
    const u = new URL(
      `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords}`,
    );
    u.searchParams.set("access_token", MAPBOX_TOKEN);
    u.searchParams.set("overview", "false");
    u.searchParams.set("alternatives", "false");
    u.searchParams.set("annotations", "duration,distance");
    const r = await fetch(u);
    if (!r.ok) {
      console.error("[public-maps-proxy] mapbox directions", r.status);
      return json({ error: "Upstream error", status: r.status }, 502);
    }
    const data = await r.json();
    const route = data.routes?.[0];
    if (!route) return json({ error: "No route" }, 404);
    return json({
      distanceKm: Math.round((route.distance / 1000) * 100) / 100,
      durationMin: Math.round(route.duration / 60),
    });
  } catch (err) {
    console.error("[public-maps-proxy] unexpected", (err as Error).message);
    return json({ error: "Server error" }, 500);
  }
});
