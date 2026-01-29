import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Demo company ID - hardcoded for security
const DEMO_COMPANY_ID = '4925e17e-2642-41b0-9a0f-687a753c922e';

// Belgian cities with coordinates for realistic ride generation
const BELGIAN_LOCATIONS = [
  { name: 'Brussel Centraal', lat: 50.8453, lng: 4.3570 },
  { name: 'Brussel Zuid', lat: 50.8354, lng: 4.3365 },
  { name: 'Brussel Noord', lat: 50.8605, lng: 4.3607 },
  { name: 'Brussels Airport', lat: 50.9014, lng: 4.4844 },
  { name: 'Antwerpen Centraal', lat: 51.2172, lng: 4.4213 },
  { name: 'Antwerpen Zuid', lat: 51.1966, lng: 4.3932 },
  { name: 'Gent Sint-Pieters', lat: 51.0359, lng: 3.7107 },
  { name: 'Leuven Station', lat: 50.8815, lng: 4.7155 },
  { name: 'Mechelen Station', lat: 51.0177, lng: 4.4826 },
  { name: 'Zaventem Centrum', lat: 50.8819, lng: 4.4684 },
  { name: 'Vilvoorde Station', lat: 50.9283, lng: 4.4296 },
  { name: 'Hasselt Station', lat: 50.9307, lng: 5.3378 },
  { name: 'Charleroi Airport', lat: 50.4592, lng: 4.4538 },
  { name: 'Brugge Station', lat: 51.1978, lng: 3.2170 },
  { name: 'Oostende Station', lat: 51.2281, lng: 2.9253 },
  { name: 'Kortrijk Station', lat: 50.8240, lng: 3.2637 },
  { name: 'Aalst Station', lat: 50.9423, lng: 4.0350 },
  { name: 'Dendermonde', lat: 51.0281, lng: 4.1007 },
  { name: 'Sint-Niklaas', lat: 51.1633, lng: 4.1442 },
  { name: 'Turnhout', lat: 51.3227, lng: 4.9447 },
];

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

function getRandomLocation() {
  const loc = BELGIAN_LOCATIONS[randomInt(0, BELGIAN_LOCATIONS.length - 1)];
  return {
    lat: loc.lat + randomBetween(-0.02, 0.02),
    lng: loc.lng + randomBetween(-0.02, 0.02),
  };
}

function generateRideNumber(): string {
  const year = new Date().getFullYear();
  const random = randomInt(10000, 99999);
  return `APEX-${year}-${random}`;
}

// Get rides to add based on hour of day (more during peak hours)
function getRidesToAdd(hour: number): number {
  // Peak morning: 07:00-09:00
  if (hour >= 7 && hour < 9) return randomInt(4, 6);
  // Peak evening: 17:00-19:00
  if (hour >= 17 && hour < 19) return randomInt(4, 6);
  // Night hours: 02:00-06:00
  if (hour >= 2 && hour < 6) return randomInt(1, 2);
  // Late night: 22:00-02:00
  if (hour >= 22 || hour < 2) return randomInt(2, 3);
  // Regular hours
  return randomInt(2, 4);
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Starting demo ride simulation...');

    // Step 1: Count demo rides
    const { count: demoRidesCount, error: demoCountError } = await supabase
      .from('rides')
      .select('*', { count: 'exact', head: true })
      .eq('company_id', DEMO_COMPANY_ID);

    if (demoCountError) {
      console.error('Error counting demo rides:', demoCountError);
      throw demoCountError;
    }

    // Step 2: Count real company rides (all non-demo companies)
    const { count: realRidesCount, error: realCountError } = await supabase
      .from('rides')
      .select('*', { count: 'exact', head: true })
      .neq('company_id', DEMO_COMPANY_ID);

    if (realCountError) {
      console.error('Error counting real rides:', realCountError);
      throw realCountError;
    }

    const demoRides = demoRidesCount || 0;
    const realRides = realRidesCount || 0;

    console.log(`Current counts - Demo: ${demoRides}, Real: ${realRides}`);

    // Step 3: Determine action based on ratio
    const currentHour = new Date().getUTCHours();
    let action: 'add' | 'remove' | 'none' = 'none';
    let targetCount = 0;

    // Business logic:
    // - If real rides are still 0 or very low, keep adding to demo
    // - If real rides exceed demo, start removing old demo rides
    // - Minimum demo rides: 1000 (credibility)
    // - Maximum demo rides: 100000 (realistic)
    
    const MIN_DEMO_RIDES = 1000;
    const MAX_DEMO_RIDES = 100000;
    
    if (realRides === 0) {
      // No real companies yet - keep growing demo steadily
      if (demoRides < MAX_DEMO_RIDES) {
        action = 'add';
        targetCount = getRidesToAdd(currentHour);
      }
    } else if (demoRides > realRides * 1.5 && demoRides > MIN_DEMO_RIDES) {
      // Demo is more than 1.5x real rides - start reducing
      action = 'remove';
      targetCount = randomInt(1, 3);
    } else if (demoRides < MAX_DEMO_RIDES) {
      // Keep growing but slower when real rides exist
      action = 'add';
      targetCount = Math.max(1, getRidesToAdd(currentHour) - 1);
    }

    console.log(`Action: ${action}, Target count: ${targetCount}`);

    let result = { action, count: 0, message: '' };

    if (action === 'add' && targetCount > 0) {
      // Get demo drivers and their vehicle assignments
      const { data: assignments, error: assignmentError } = await supabase
        .from('assignments')
        .select(`
          driver_id,
          vehicle_id,
          drivers!inner(id, company_id)
        `)
        .eq('is_active', true)
        .eq('drivers.company_id', DEMO_COMPANY_ID);

      if (assignmentError) {
        console.error('Error fetching assignments:', assignmentError);
        throw assignmentError;
      }

      if (!assignments || assignments.length === 0) {
        console.log('No active assignments found for demo company');
        return new Response(
          JSON.stringify({ success: true, message: 'No active assignments to create rides' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Generate rides
      const rides = [];
      const now = new Date();

      for (let i = 0; i < targetCount; i++) {
        const assignment = assignments[randomInt(0, assignments.length - 1)];
        
        // Generate realistic ride time (within last few hours)
        const hoursAgo = randomBetween(0, 3);
        const startTime = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
        const durationMinutes = randomInt(8, 45);
        const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);

        const startLoc = getRandomLocation();
        const endLoc = getRandomLocation();

        // Calculate distance (approximate using coordinates)
        const latDiff = Math.abs(endLoc.lat - startLoc.lat);
        const lngDiff = Math.abs(endLoc.lng - startLoc.lng);
        const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff) * 111; // ~111km per degree
        const normalizedDistance = Math.max(3, Math.min(35, distance + randomBetween(-2, 5)));

        // Calculate cost
        const baseFare = 3.50;
        const perKm = randomBetween(2.0, 2.8);
        const cost = baseFare + (normalizedDistance * perKm) + randomBetween(0, 5);

        rides.push({
          company_id: DEMO_COMPANY_ID,
          driver_id: assignment.driver_id,
          vehicle_id: assignment.vehicle_id,
          ritnummer: generateRideNumber(),
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          start_lat: startLoc.lat,
          start_lng: startLoc.lng,
          end_lat: endLoc.lat,
          end_lng: endLoc.lng,
          distance: Math.round(normalizedDistance * 100) / 100,
          cost: Math.round(cost * 100) / 100,
          chiron_status: 'aankomst',
        });
      }

      const { error: insertError } = await supabase
        .from('rides')
        .insert(rides);

      if (insertError) {
        console.error('Error inserting rides:', insertError);
        throw insertError;
      }

      result = {
        action: 'add',
        count: rides.length,
        message: `Added ${rides.length} demo rides`,
      };
    } else if (action === 'remove' && targetCount > 0) {
      // Remove oldest demo rides (only if above minimum)
      const { data: oldestRides, error: fetchError } = await supabase
        .from('rides')
        .select('id')
        .eq('company_id', DEMO_COMPANY_ID)
        .order('created_at', { ascending: true })
        .limit(targetCount);

      if (fetchError) {
        console.error('Error fetching oldest rides:', fetchError);
        throw fetchError;
      }

      if (oldestRides && oldestRides.length > 0) {
        const idsToDelete = oldestRides.map(r => r.id);
        
        const { error: deleteError } = await supabase
          .from('rides')
          .delete()
          .in('id', idsToDelete);

        if (deleteError) {
          console.error('Error deleting rides:', deleteError);
          throw deleteError;
        }

        result = {
          action: 'remove',
          count: idsToDelete.length,
          message: `Removed ${idsToDelete.length} old demo rides`,
        };
      }
    } else {
      result = {
        action: 'none',
        count: 0,
        message: 'No action needed - demo rides balanced',
      };
    }

    console.log('Simulation complete:', result);

    return new Response(
      JSON.stringify({
        success: true,
        ...result,
        stats: {
          demoRides,
          realRides,
          hour: currentHour,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in demo ride simulation:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
