import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Cache duration in seconds (5 minutes)
const CACHE_DURATION = 300;

// In-memory cache
let cachedStats: { data: any; timestamp: number } | null = null;

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Check cache first
    const now = Date.now();
    if (cachedStats && (now - cachedStats.timestamp) < CACHE_DURATION * 1000) {
      console.log('Returning cached stats');
      return new Response(JSON.stringify(cachedStats.data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create Supabase client with service role key for anonymous access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get total rides count (only completed/aankomst rides, excluding demo rides)
    const { count: totalRides, error: ridesError } = await supabase
      .from('rides')
      .select('id, companies!inner(is_demo)', { count: 'exact', head: true })
      .eq('is_demo', false)
      .eq('companies.is_demo', false)
      .in('chiron_status', ['aankomst', 'completed']);

    if (ridesError) {
      console.error('Error fetching rides count:', ridesError);
      throw ridesError;
    }

    // Get active vehicles count (status = 'active')
    const { count: activeVehicles, error: vehiclesError } = await supabase
      .from('vehicles')
      .select('id, companies!inner(is_demo)', { count: 'exact', head: true })
      .eq('status', 'active')
      .eq('companies.is_demo', false);

    if (vehiclesError) {
      console.error('Error fetching vehicles count:', vehiclesError);
      throw vehiclesError;
    }

    // Get active companies count (non-internal, status = 'active', has at least 1 vehicle or ride)
    const { data: companies, error: companiesError } = await supabase
      .from('companies')
      .select('id')
      .eq('status', 'active')
      .or('is_internal.is.null,is_internal.eq.false')
      .eq('is_demo', false);

    if (companiesError) {
      console.error('Error fetching companies:', companiesError);
      throw companiesError;
    }

    // Filter to only companies with vehicles or rides
    let activeCompanies = 0;
    if (companies) {
      for (const company of companies) {
        const { count: vehicleCount } = await supabase
          .from('vehicles')
          .select('*', { count: 'exact', head: true })
          .eq('company_id', company.id);
        
        if (vehicleCount && vehicleCount > 0) {
          activeCompanies++;
        }
      }
    }

    const stats = {
      total_rides: totalRides || 0,
      active_vehicles: activeVehicles || 0,
      active_companies: activeCompanies || 0,
      last_updated: new Date().toISOString(),
    };

    // Update cache
    cachedStats = {
      data: stats,
      timestamp: now,
    };

    console.log('Public stats retrieved:', stats);

    return new Response(JSON.stringify(stats), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in get-public-stats:', error);
    
    // Return cached data if available, even if stale
    if (cachedStats) {
      console.log('Returning stale cached stats due to error');
      return new Response(JSON.stringify(cachedStats.data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({
      total_rides: 0,
      active_vehicles: 0,
      active_companies: 0,
      last_updated: new Date().toISOString(),
      fallback: true,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
