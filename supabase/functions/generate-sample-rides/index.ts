import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Belgian city coordinates for realistic rides
const BELGIAN_LOCATIONS = [
  { name: "Brussel Centraal", lat: 50.8466, lng: 4.3528 },
  { name: "Brussel Zuid", lat: 50.8354, lng: 4.3365 },
  { name: "Antwerpen Centraal", lat: 51.2172, lng: 4.4211 },
  { name: "Gent Sint-Pieters", lat: 51.0359, lng: 3.7108 },
  { name: "Leuven", lat: 50.8798, lng: 4.7005 },
  { name: "Mechelen", lat: 51.0176, lng: 4.4835 },
  { name: "Zaventem Luchthaven", lat: 50.9014, lng: 4.4844 },
  { name: "Brugge", lat: 51.2093, lng: 3.2247 },
  { name: "Hasselt", lat: 50.9307, lng: 5.3325 },
  { name: "Kortrijk", lat: 50.8279, lng: 3.2649 },
  { name: "Aalst", lat: 50.9380, lng: 4.0355 },
  { name: "Sint-Niklaas", lat: 51.1560, lng: 4.1432 },
  { name: "Vilvoorde", lat: 50.9275, lng: 4.4285 },
  { name: "Dendermonde", lat: 51.0283, lng: 4.1012 },
  { name: "Genk", lat: 50.9654, lng: 5.5002 },
];

function jitter(val: number, range = 0.005): number {
  return val + (Math.random() - 0.5) * 2 * range;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ============= AUTH GUARD =============
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { companyId } = await req.json();
    if (!companyId) {
      return new Response(JSON.stringify({ error: "companyId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is manager of this company or platform_admin
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", userId);
    const allowed = (roleRows ?? []).some(
      (r: { role: string; company_id: string | null }) =>
        r.role === "platform_admin" ||
        (r.role === "company_manager" && r.company_id === companyId)
    );
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if real (non-test) completed rides already exist
    const { data: existingRides } = await supabase
      .from("rides")
      .select("id")
      .eq("company_id", companyId)
      .eq("chiron_status", "aankomst")
      .not("ritnummer", "like", "TEST-%")
      .or("is_error.eq.false,is_error.is.null")
      .limit(1);

    if (existingRides && existingRides.length > 0) {
      return new Response(
        JSON.stringify({ success: true, generated: 0, message: "Rides already exist" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch an active driver for this company
    const { data: driver } = await supabase
      .from("drivers")
      .select("id, name, bestuurderspasnummer")
      .eq("company_id", companyId)
      .eq("status", "active")
      .limit(1)
      .single();

    if (!driver) {
      return new Response(
        JSON.stringify({ success: false, error: "No active driver found. Add a driver first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch an active vehicle for this company
    const { data: vehicle } = await supabase
      .from("vehicles")
      .select("id, nummerplaat")
      .eq("company_id", companyId)
      .eq("status", "active")
      .limit(1)
      .single();

    if (!vehicle) {
      return new Response(
        JSON.stringify({ success: false, error: "No active vehicle found. Add a vehicle first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate 10 realistic rides spread over the last 3 days
    const now = new Date();
    const rides = [];

    for (let i = 0; i < 10; i++) {
      // Spread rides over the past 3 days
      const daysAgo = Math.floor(i / 4); // ~3-4 rides per day
      const baseDate = new Date(now);
      baseDate.setDate(baseDate.getDate() - daysAgo);

      // Random hour between 6:00 and 22:00
      const hour = randomInt(6, 21);
      const minute = randomInt(0, 59);
      baseDate.setHours(hour, minute, 0, 0);

      const startTime = new Date(baseDate);
      // Ride duration: 10-40 minutes
      const durationMinutes = randomInt(10, 40);
      const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);

      // Pick two different locations
      const startIdx = randomInt(0, BELGIAN_LOCATIONS.length - 1);
      let endIdx = randomInt(0, BELGIAN_LOCATIONS.length - 1);
      while (endIdx === startIdx) {
        endIdx = randomInt(0, BELGIAN_LOCATIONS.length - 1);
      }

      const startLoc = BELGIAN_LOCATIONS[startIdx];
      const endLoc = BELGIAN_LOCATIONS[endIdx];

      const year = now.getFullYear();
      const ritnummer = `APEX-${year}-${String(randomInt(10000, 99999))}`;

      rides.push({
        company_id: companyId,
        driver_id: driver.id,
        vehicle_id: vehicle.id,
        ritnummer,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        start_lat: jitter(startLoc.lat),
        start_lng: jitter(startLoc.lng),
        end_lat: jitter(endLoc.lat),
        end_lng: jitter(endLoc.lng),
        chiron_status: "aankomst",
        is_error: false,
      });
    }

    const { error: insertError } = await supabase.from("rides").insert(rides);

    if (insertError) {
      console.error("Insert error:", insertError);
      return new Response(
        JSON.stringify({ success: false, error: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, generated: rides.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
