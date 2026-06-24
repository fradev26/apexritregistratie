import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Demo company ID
const DEMO_COMPANY_ID = '4925e17e-2642-41b0-9a0f-687a753c922e';

// Belgian vehicle data
const VEHICLES_DATA = [
  { nummerplaat: '1-MBE-201', brand: 'Mercedes-Benz', model: 'E-Klasse' },
  { nummerplaat: '1-MBV-202', brand: 'Mercedes-Benz', model: 'V-Klasse' },
  { nummerplaat: '1-MBT-203', brand: 'Mercedes-Benz', model: 'Vito' },
  { nummerplaat: '1-TOY-301', brand: 'Toyota', model: 'Camry Hybrid' },
  { nummerplaat: '1-PRI-302', brand: 'Toyota', model: 'Prius' },
  { nummerplaat: '1-COR-303', brand: 'Toyota', model: 'Corolla' },
  { nummerplaat: '1-VWP-401', brand: 'Volkswagen', model: 'Passat' },
  { nummerplaat: '1-VWT-402', brand: 'Volkswagen', model: 'Touran' },
  { nummerplaat: '1-VWC-403', brand: 'Volkswagen', model: 'Caddy' },
  { nummerplaat: '1-SKS-501', brand: 'Skoda', model: 'Superb' },
  { nummerplaat: '1-SKO-502', brand: 'Skoda', model: 'Octavia' },
  { nummerplaat: '1-TES-601', brand: 'Tesla', model: 'Model 3' },
  { nummerplaat: '1-TEY-602', brand: 'Tesla', model: 'Model Y' },
  { nummerplaat: '1-HYU-701', brand: 'Hyundai', model: 'Ioniq 6' },
  { nummerplaat: '1-KIA-801', brand: 'Kia', model: 'EV6' },
  { nummerplaat: '1-BMW-901', brand: 'BMW', model: '5 Serie' },
  { nummerplaat: '1-AUD-101', brand: 'Audi', model: 'A6' },
];

// Belgian driver names
const DRIVERS_DATA = [
  { name: 'Pieter Janssens', email: 'pieter.janssens@demo.be', bestuurderspasnummer: 'BP-2024-001' },
  { name: 'Marie Peeters', email: 'marie.peeters@demo.be', bestuurderspasnummer: 'BP-2024-002' },
  { name: 'Thomas Maes', email: 'thomas.maes@demo.be', bestuurderspasnummer: 'BP-2024-003' },
  { name: 'Sarah Willems', email: 'sarah.willems@demo.be', bestuurderspasnummer: 'BP-2024-004' },
  { name: 'Kevin Claes', email: 'kevin.claes@demo.be', bestuurderspasnummer: 'BP-2024-005' },
  { name: 'Emma Goossens', email: 'emma.goossens@demo.be', bestuurderspasnummer: 'BP-2024-006' },
  { name: 'Lucas Wouters', email: 'lucas.wouters@demo.be', bestuurderspasnummer: 'BP-2024-007' },
  { name: 'Julie Jacobs', email: 'julie.jacobs@demo.be', bestuurderspasnummer: 'BP-2024-008' },
  { name: 'Michiel Mertens', email: 'michiel.mertens@demo.be', bestuurderspasnummer: 'BP-2024-009' },
  { name: 'Sophie De Smedt', email: 'sophie.desmedt@demo.be', bestuurderspasnummer: 'BP-2024-010' },
  { name: 'Jef Hermans', email: 'jef.hermans@demo.be', bestuurderspasnummer: 'BP-2024-011' },
  { name: 'Lisa Van Damme', email: 'lisa.vandamme@demo.be', bestuurderspasnummer: 'BP-2024-012' },
  { name: 'Bram Pauwels', email: 'bram.pauwels@demo.be', bestuurderspasnummer: 'BP-2024-013' },
  { name: 'Lotte Michiels', email: 'lotte.michiels@demo.be', bestuurderspasnummer: 'BP-2024-014' },
  { name: 'Ruben Claessens', email: 'ruben.claessens@demo.be', bestuurderspasnummer: 'BP-2024-015' },
  { name: 'Amber Verhoeven', email: 'amber.verhoeven@demo.be', bestuurderspasnummer: 'BP-2024-016' },
  { name: 'Wout Aerts', email: 'wout.aerts@demo.be', bestuurderspasnummer: 'BP-2024-017' },
  { name: 'Charlotte Lemmens', email: 'charlotte.lemmens@demo.be', bestuurderspasnummer: 'BP-2024-018' },
  { name: 'Dries Cools', email: 'dries.cools@demo.be', bestuurderspasnummer: 'BP-2024-019' },
  { name: 'Noor Van Den Berg', email: 'noor.vandenberg@demo.be', bestuurderspasnummer: 'BP-2024-020' },
  { name: 'Stijn Vandenberghe', email: 'stijn.vandenberghe@demo.be', bestuurderspasnummer: 'BP-2024-021' },
  { name: 'Fien Devos', email: 'fien.devos@demo.be', bestuurderspasnummer: 'BP-2024-022' },
  { name: 'Jonas Vermeersch', email: 'jonas.vermeersch@demo.be', bestuurderspasnummer: 'BP-2024-023' },
  { name: 'Laura Thijs', email: 'laura.thijs@demo.be', bestuurderspasnummer: 'BP-2024-024' },
  { name: 'Robbe Smeets', email: 'robbe.smeets@demo.be', bestuurderspasnummer: 'BP-2024-025' },
  { name: 'Hannah Bogaert', email: 'hannah.bogaert@demo.be', bestuurderspasnummer: 'BP-2024-026' },
  { name: 'Sam De Wolf', email: 'sam.dewolf@demo.be', bestuurderspasnummer: 'BP-2024-027' },
  { name: 'Elien Martens', email: 'elien.martens@demo.be', bestuurderspasnummer: 'BP-2024-028' },
];

// Belgian cities with coordinates
const BELGIAN_LOCATIONS = [
  { name: 'Brussels', lat: 50.8503, lng: 4.3517 },
  { name: 'Antwerp', lat: 51.2194, lng: 4.4025 },
  { name: 'Ghent', lat: 51.0543, lng: 3.7174 },
  { name: 'Brussels Airport', lat: 50.9014, lng: 4.4844 },
  { name: 'Leuven', lat: 50.8798, lng: 4.7005 },
  { name: 'Mechelen', lat: 51.0259, lng: 4.4776 },
];

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

function randomLocation() {
  const loc = BELGIAN_LOCATIONS[randomInt(0, BELGIAN_LOCATIONS.length - 1)];
  return {
    lat: loc.lat + randomBetween(-0.05, 0.05),
    lng: loc.lng + randomBetween(-0.05, 0.05),
  };
}

function generateRideNumber(index: number): string {
  return `APEX-2025-${String(index).padStart(4, '0')}`;
}

// Generate realistic ride times (more rides during peak hours)
function generateRideTime(date: Date): Date {
  const hour = getWeightedHour();
  const minute = randomInt(0, 59);
  const rideDate = new Date(date);
  rideDate.setHours(hour, minute, randomInt(0, 59), 0);
  return rideDate;
}

function getWeightedHour(): number {
  const rand = Math.random();
  // Peak morning: 07:00-09:00 (30% chance)
  if (rand < 0.15) return randomInt(7, 8);
  // Peak evening: 17:00-19:00 (30% chance)
  if (rand < 0.30) return randomInt(17, 18);
  // Late night: 22:00-02:00 (15% chance)
  if (rand < 0.40) return randomInt(22, 23);
  if (rand < 0.45) return randomInt(0, 1);
  // Regular hours: rest of day
  return randomInt(6, 23);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // ============= AUTH GUARD — platform_admin only =============
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabase.auth.getUser(token);
    if (!userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: roleRow } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .eq('role', 'platform_admin')
      .maybeSingle();
    if (!roleRow) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Starting demo data seeding for Demo Taxi BV...');

    // Step 1: Delete existing demo rides
    console.log('Deleting existing rides...');
    const { error: deleteRidesError } = await supabase
      .from('rides')
      .delete()
      .eq('company_id', DEMO_COMPANY_ID);
    
    if (deleteRidesError) {
      console.error('Error deleting rides:', deleteRidesError);
    }

    // Step 2: Delete existing assignments
    console.log('Deleting existing assignments...');
    const { error: deleteAssignmentsError } = await supabase
      .from('assignments')
      .delete()
      .in('driver_id', (await supabase.from('drivers').select('id').eq('company_id', DEMO_COMPANY_ID)).data?.map(d => d.id) || []);

    // Step 3: Get existing vehicles and drivers to avoid duplicates
    const { data: existingVehicles } = await supabase
      .from('vehicles')
      .select('nummerplaat')
      .eq('company_id', DEMO_COMPANY_ID);

    const { data: existingDrivers } = await supabase
      .from('drivers')
      .select('email')
      .eq('company_id', DEMO_COMPANY_ID);

    const existingPlates = new Set(existingVehicles?.map(v => v.nummerplaat) || []);
    const existingEmails = new Set(existingDrivers?.map(d => d.email) || []);

    // Step 4: Add vehicles (skip existing ones)
    console.log('Adding vehicles...');
    const newVehicles = VEHICLES_DATA.filter(v => !existingPlates.has(v.nummerplaat));
    
    if (newVehicles.length > 0) {
      const { error: vehiclesError } = await supabase
        .from('vehicles')
        .insert(newVehicles.map(v => ({
          ...v,
          company_id: DEMO_COMPANY_ID,
          status: 'active',
        })));
      
      if (vehiclesError) {
        console.error('Error inserting vehicles:', vehiclesError);
        throw vehiclesError;
      }
    }
    console.log(`Added ${newVehicles.length} new vehicles`);

    // Step 5: Add drivers (skip existing ones)
    console.log('Adding drivers...');
    const newDrivers = DRIVERS_DATA.filter(d => !existingEmails.has(d.email));
    
    if (newDrivers.length > 0) {
      const { error: driversError } = await supabase
        .from('drivers')
        .insert(newDrivers.map(d => ({
          ...d,
          company_id: DEMO_COMPANY_ID,
          status: 'active',
        })));
      
      if (driversError) {
        console.error('Error inserting drivers:', driversError);
        throw driversError;
      }
    }
    console.log(`Added ${newDrivers.length} new drivers`);

    // Step 6: Get all vehicles and drivers for assignments
    const { data: allVehicles } = await supabase
      .from('vehicles')
      .select('id')
      .eq('company_id', DEMO_COMPANY_ID);

    const { data: allDrivers } = await supabase
      .from('drivers')
      .select('id')
      .eq('company_id', DEMO_COMPANY_ID);

    if (!allVehicles || !allDrivers) {
      throw new Error('Failed to fetch vehicles or drivers');
    }

    console.log(`Total vehicles: ${allVehicles.length}, Total drivers: ${allDrivers.length}`);

    // Step 7: Create assignments (each driver to a vehicle, some vehicles have multiple drivers)
    console.log('Creating assignments...');
    const assignments = allDrivers.map((driver, index) => ({
      driver_id: driver.id,
      vehicle_id: allVehicles[index % allVehicles.length].id,
      start_date: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      is_active: true,
    }));

    const { error: assignmentsError } = await supabase
      .from('assignments')
      .insert(assignments);

    if (assignmentsError) {
      console.error('Error inserting assignments:', assignmentsError);
      throw assignmentsError;
    }
    console.log(`Created ${assignments.length} assignments`);

    // Step 8: Generate rides for the entire year (365 days)
    console.log('Generating rides for full year...');
    const rides = [];
    let rideNumber = 847; // Start with offset - company existed before tracking
    const now = new Date();

    for (let daysAgo = 365; daysAgo >= 0; daysAgo--) {
      const date = new Date(now);
      date.setDate(date.getDate() - daysAgo);
      
      // More rides on weekdays, fewer on weekends, with multiple layers of variation
      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      
      // Multiple variation factors to avoid round numbers
      const baseRides = isWeekend ? randomInt(26, 44) : randomInt(41, 69);
      const randomModifier = randomInt(-3, 7);
      const dayModifier = (daysAgo % 7) + randomInt(-2, 2);
      const ridesPerDay = Math.max(20, baseRides + randomModifier + dayModifier);

      for (let i = 0; i < ridesPerDay; i++) {
        const driverIndex = randomInt(0, allDrivers.length - 1);
        const vehicleIndex = driverIndex % allVehicles.length;
        
        const startTime = generateRideTime(date);
        const durationMinutes = randomInt(8, 45); // 8-45 minute rides
        const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
        
        const startLoc = randomLocation();
        const endLoc = randomLocation();

        rides.push({
          company_id: DEMO_COMPANY_ID,
          driver_id: allDrivers[driverIndex].id,
          vehicle_id: allVehicles[vehicleIndex].id,
          ritnummer: generateRideNumber(rideNumber),
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          start_lat: startLoc.lat,
          start_lng: startLoc.lng,
          end_lat: endLoc.lat,
          end_lng: endLoc.lng,
          chiron_status: 'aankomst',
        });

        rideNumber++;
      }
    }

    console.log(`Generated ${rides.length} rides, inserting in batches...`);

    // Insert rides in batches of 500
    const batchSize = 500;
    for (let i = 0; i < rides.length; i += batchSize) {
      const batch = rides.slice(i, i + batchSize);
      const { error: ridesError } = await supabase
        .from('rides')
        .insert(batch);

      if (ridesError) {
        console.error(`Error inserting rides batch ${i / batchSize + 1}:`, ridesError);
        throw ridesError;
      }
      console.log(`Inserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(rides.length / batchSize)}`);
    }

    // Calculate summary stats
    const summary = {
      vehicles_added: newVehicles.length,
      total_vehicles: allVehicles.length,
      drivers_added: newDrivers.length,
      total_drivers: allDrivers.length,
      assignments_created: assignments.length,
      rides_created: rides.length,
    };

    console.log('Demo data seeding completed!', summary);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Demo data created successfully',
        summary,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error seeding demo data:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
