import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Check if platform admin already exists
    const { data: existingAdmin } = await supabase
      .from('user_roles')
      .select('id')
      .eq('role', 'platform_admin')
      .limit(1)

    // Create platform admin if doesn't exist
    if (!existingAdmin || existingAdmin.length === 0) {
      const { data: adminAuth, error: adminAuthError } = await supabase.auth.admin.createUser({
        email: 'admin@apex.taxi',
        password: 'ApexAdmin2025!',
        email_confirm: true
      })

      if (adminAuthError && !adminAuthError.message.includes('already been registered')) {
        throw new Error(`Admin auth creation failed: ${adminAuthError.message}`)
      }

      if (adminAuth?.user) {
        await supabase
          .from('user_roles')
          .insert({
            user_id: adminAuth.user.id,
            role: 'platform_admin',
            company_id: null
          })
      }
    }

    // Check if demo company already exists
    const { data: existingCompany } = await supabase
      .from('companies')
      .select('id')
      .eq('kbo_number', '0123456789')
      .single()

    if (existingCompany) {
      return new Response(
        JSON.stringify({ 
          message: 'Development data already exists',
          credentials: {
            admin: { email: 'admin@apex.taxi', password: 'ApexAdmin2025!', route: '/admin' },
            manager: { email: 'manager@demo.taxi', password: 'Demo123!', route: '/manager' },
            driver: { email: 'chauffeur@demo.taxi', password: 'Driver123!', route: '/driver' }
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 1. Create Demo Company
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .insert({
        name: 'Demo Taxi BV',
        kbo_number: '0123456789',
        btw_number: 'BE0123456789',
        contact_email: 'info@demo.taxi',
        contact_phone: '+32 123 456 789',
        status: 'active'
      })
      .select()
      .single()

    if (companyError) throw new Error(`Company creation failed: ${companyError.message}`)

    // 2. Create Manager Auth User
    const { data: managerAuth, error: managerAuthError } = await supabase.auth.admin.createUser({
      email: 'manager@demo.taxi',
      password: 'Demo123!',
      email_confirm: true
    })

    if (managerAuthError) throw new Error(`Manager auth creation failed: ${managerAuthError.message}`)

    // 3. Create Manager Role
    const { error: managerRoleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: managerAuth.user.id,
        role: 'company_manager',
        company_id: company.id
      })

    if (managerRoleError) throw new Error(`Manager role creation failed: ${managerRoleError.message}`)

    // 4. Create Driver Auth User
    const { data: driverAuth, error: driverAuthError } = await supabase.auth.admin.createUser({
      email: 'chauffeur@demo.taxi',
      password: 'Driver123!',
      email_confirm: true
    })

    if (driverAuthError) throw new Error(`Driver auth creation failed: ${driverAuthError.message}`)

    // 5. Create Driver Record
    const { data: driver, error: driverError } = await supabase
      .from('drivers')
      .insert({
        name: 'Jan De Vries',
        email: 'chauffeur@demo.taxi',
        company_id: company.id,
        user_id: driverAuth.user.id,
        bestuurderspasnummer: 'TEST-001',
        date_of_birth: '1985-06-15',
        status: 'active'
      })
      .select()
      .single()

    if (driverError) throw new Error(`Driver creation failed: ${driverError.message}`)

    // 6. Create Vehicle
    const { data: vehicle, error: vehicleError } = await supabase
      .from('vehicles')
      .insert({
        nummerplaat: '1-ABC-123',
        brand: 'Toyota',
        model: 'Camry',
        company_id: company.id,
        status: 'active'
      })
      .select()
      .single()

    if (vehicleError) throw new Error(`Vehicle creation failed: ${vehicleError.message}`)

    // 7. Create Assignment
    const { error: assignmentError } = await supabase
      .from('assignments')
      .insert({
        driver_id: driver.id,
        vehicle_id: vehicle.id,
        start_date: new Date().toISOString().split('T')[0],
        is_active: true
      })

    if (assignmentError) throw new Error(`Assignment creation failed: ${assignmentError.message}`)

    // 8. Create Demo Chiron API Credentials
    const { error: credentialsError } = await supabase
      .from('company_api_credentials')
      .insert({
        company_id: company.id,
        provider: 'chiron',
        client_id: 'DEMO-CLIENT-ID',
        client_secret: 'DEMO-CLIENT-SECRET',
        is_active: true,
        environment: 'test'
      })

    if (credentialsError) throw new Error(`Credentials creation failed: ${credentialsError.message}`)

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Development data created successfully',
        data: {
          company: { id: company.id, name: company.name },
          manager: { email: 'manager@demo.taxi' },
          driver: { id: driver.id, name: driver.name, email: 'chauffeur@demo.taxi' },
          vehicle: { id: vehicle.id, nummerplaat: vehicle.nummerplaat }
        },
        credentials: {
          admin: { email: 'admin@apex.taxi', password: 'ApexAdmin2025!', route: '/admin' },
          manager: { email: 'manager@demo.taxi', password: 'Demo123!', route: '/manager' },
          driver: { email: 'chauffeur@demo.taxi', password: 'Driver123!', route: '/driver' }
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Seed error:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
