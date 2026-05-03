// Public booking endpoint — anonymous, slug-resolved, throttled.
// GET ?slug=...        → returns minimal tenant config (no secrets)
// POST { slug, ... }   → creates customer (optional) + ride via SECURITY DEFINER RPC
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;

async function hashIp(ip: string): Promise<string> {
  const buf = new TextEncoder().encode(`apex-booking::${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

function jsonResp(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface PostBody {
  slug?: string;
  pickup_address?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  dropoff_address?: string;
  dropoff_lat?: number;
  dropoff_lng?: number;
  pickup_time?: string; // ISO
  price_eur?: number;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
}

function validatePost(b: PostBody): string | null {
  if (!b.slug || !SLUG_RE.test(b.slug)) return "invalid_slug";
  if (!b.pickup_address || b.pickup_address.length > 300) return "invalid_pickup";
  if (!b.dropoff_address || b.dropoff_address.length > 300) return "invalid_dropoff";
  if (
    typeof b.pickup_lat !== "number" || typeof b.pickup_lng !== "number" ||
    typeof b.dropoff_lat !== "number" || typeof b.dropoff_lng !== "number"
  ) return "invalid_coords";
  if (Math.abs(b.pickup_lat) > 90 || Math.abs(b.dropoff_lat) > 90) return "invalid_coords";
  if (Math.abs(b.pickup_lng) > 180 || Math.abs(b.dropoff_lng) > 180) return "invalid_coords";
  if (!b.pickup_time) return "invalid_time";
  const t = Date.parse(b.pickup_time);
  if (isNaN(t)) return "invalid_time";
  if (t < Date.now() - 5 * 60_000) return "time_in_past";
  if (t > Date.now() + 365 * 24 * 3600_000) return "time_too_far";
  if (b.price_eur != null && (typeof b.price_eur !== "number" || b.price_eur < 0 || b.price_eur > 99999))
    return "invalid_price";
  if (b.customer_name && b.customer_name.length > 120) return "invalid_name";
  if (b.customer_phone && b.customer_phone.length > 40) return "invalid_phone";
  if (b.customer_email && b.customer_email.length > 200) return "invalid_email";
  if (b.customer_email && !/.+@.+\..+/.test(b.customer_email)) return "invalid_email";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    if (req.method === "GET") {
      const u = new URL(req.url);
      const slug = u.searchParams.get("slug") ?? "";
      if (!SLUG_RE.test(slug)) return jsonResp({ error: "invalid_slug" }, 400);

      const { data, error } = await supabase.rpc("get_public_booking_config", { _slug: slug });
      if (error) return jsonResp({ error: "lookup_failed" }, 500);
      if (!data) return jsonResp({ error: "not_found" }, 404);
      if (!(data as { enabled?: boolean }).enabled) return jsonResp({ error: "disabled" }, 403);
      return jsonResp(data);
    }

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as PostBody;
      const validationErr = validatePost(body);
      if (validationErr) return jsonResp({ error: validationErr }, 400);

      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("cf-connecting-ip") ||
        "0.0.0.0";
      const ipHash = await hashIp(ip);
      const ua = (req.headers.get("user-agent") ?? "").slice(0, 200);

      const { data: throttle } = await supabase.rpc("public_booking_recent_count", {
        _ip_hash: ipHash,
        _slug: body.slug,
      });
      const t = (throttle ?? {}) as { ip_recent?: number; slug_recent?: number };
      if ((t.ip_recent ?? 0) >= 5 || (t.slug_recent ?? 0) >= 30) {
        return jsonResp({ error: "rate_limited" }, 429);
      }

      const { data, error } = await supabase.rpc("create_public_booking", {
        _slug: body.slug,
        _pickup_address: body.pickup_address,
        _pickup_lat: body.pickup_lat,
        _pickup_lng: body.pickup_lng,
        _dropoff_address: body.dropoff_address,
        _dropoff_lat: body.dropoff_lat,
        _dropoff_lng: body.dropoff_lng,
        _pickup_time: body.pickup_time,
        _price_eur: body.price_eur ?? null,
        _customer_name: body.customer_name ?? null,
        _customer_phone: body.customer_phone ?? null,
        _customer_email: body.customer_email ?? null,
        _ip_hash: ipHash,
        _user_agent: ua,
      });

      if (error) {
        const msg = error.message || "";
        if (msg.includes("BOOKING_NOT_FOUND")) return jsonResp({ error: "not_found" }, 404);
        if (msg.includes("BOOKING_DISABLED")) return jsonResp({ error: "disabled" }, 403);
        console.error("create_public_booking failed", msg);
        return jsonResp({ error: "create_failed" }, 500);
      }
      return jsonResp(data, 201);
    }

    return jsonResp({ error: "method_not_allowed" }, 405);
  } catch (e) {
    console.error("public-booking unhandled", (e as Error).message);
    return jsonResp({ error: "internal" }, 500);
  }
});
