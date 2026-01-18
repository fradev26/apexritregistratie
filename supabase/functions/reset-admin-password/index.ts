import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-key',
}

interface TestAccount {
  email: string;
  password: string;
  role: 'platform_admin' | 'company_manager' | 'driver';
  companyId?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // SECURITY: Only allow this function in development/staging environments
    const environment = Deno.env.get('ENVIRONMENT') || 'production'
    if (environment === 'production') {
      console.warn('Attempted to call reset-admin-password in production environment')
      return new Response(
        JSON.stringify({ 
          error: 'This function is disabled in production for security reasons',
          hint: 'Set ENVIRONMENT secret to "development" or "staging" to enable this function'
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // SECURITY: Additional API key verification for extra protection
    const adminKey = Deno.env.get('ADMIN_FUNCTION_KEY')
    if (adminKey) {
      const providedKey = req.headers.get('x-admin-key')
      if (!providedKey || providedKey !== adminKey) {
        console.warn('Invalid or missing admin key for reset-admin-password')
        return new Response(
          JSON.stringify({ 
            error: 'Unauthorized: Invalid or missing admin key',
            hint: 'Provide the correct X-Admin-Key header'
          }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Get demo company for manager/driver accounts
    const { data: demoCompany } = await supabase
      .from('companies')
      .select('id')
      .eq('name', 'Demo Taxi BV')
      .single()

    const testAccounts: TestAccount[] = [
      { email: 'admin@apex.taxi', password: 'ApexAdmin2025!', role: 'platform_admin' },
      { email: 'manager@demo.taxi', password: 'Manager2025!', role: 'company_manager', companyId: demoCompany?.id },
      { email: 'chauffeur@demo.taxi', password: 'Chauffeur2025!', role: 'driver', companyId: demoCompany?.id },
    ]

    const results: { email: string; status: string; error?: string }[] = []

    for (const account of testAccounts) {
      try {
        // Check if user exists by email
        const { data: existingUsers } = await supabase.auth.admin.listUsers()
        const existingUser = existingUsers?.users?.find(u => u.email === account.email)

        let userId: string

        if (existingUser) {
          // Update password for existing user
          const { error: updateError } = await supabase.auth.admin.updateUserById(
            existingUser.id,
            { password: account.password }
          )

          if (updateError) {
            results.push({ email: account.email, status: 'error', error: updateError.message })
            continue
          }

          userId = existingUser.id
          results.push({ email: account.email, status: 'password_updated' })
        } else {
          // Create new user
          const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
            email: account.email,
            password: account.password,
            email_confirm: true
          })

          if (createError) {
            results.push({ email: account.email, status: 'error', error: createError.message })
            continue
          }

          userId = newUser.user.id
          results.push({ email: account.email, status: 'created' })
        }

        // Handle role based on account type
        if (account.role === 'driver') {
          // For drivers, check if driver record exists and update user_id
          const { data: existingDriver } = await supabase
            .from('drivers')
            .select('id')
            .eq('email', account.email)
            .single()

          if (existingDriver) {
            await supabase
              .from('drivers')
              .update({ user_id: userId })
              .eq('id', existingDriver.id)
          } else if (account.companyId) {
            // Create driver record
            await supabase.from('drivers').insert({
              name: 'Demo Chauffeur',
              email: account.email,
              company_id: account.companyId,
              user_id: userId,
              status: 'active'
            })
          }

          // Delete any user_roles entry for drivers (they get role from drivers table)
          await supabase
            .from('user_roles')
            .delete()
            .eq('user_id', userId)
        } else {
          // For admin/manager, ensure user_roles entry exists
          const { data: existingRole } = await supabase
            .from('user_roles')
            .select('id')
            .eq('user_id', userId)
            .single()

          if (existingRole) {
            await supabase
              .from('user_roles')
              .update({ role: account.role, company_id: account.companyId || null })
              .eq('id', existingRole.id)
          } else {
            await supabase.from('user_roles').insert({
              user_id: userId,
              role: account.role,
              company_id: account.companyId || null
            })
          }
        }

      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        results.push({ email: account.email, status: 'error', error: message })
      }
    }

    // SECURITY: Don't return passwords in response, even in development
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Test accounts processed',
        environment,
        results
        // Note: Passwords are no longer returned for security
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Reset error:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})