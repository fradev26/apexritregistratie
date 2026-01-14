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

    // Find admin user by role
    const { data: adminRole, error: roleError } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'platform_admin')
      .limit(1)
      .single()

    if (roleError || !adminRole) {
      // Create new admin if doesn't exist
      const { data: newAdmin, error: createError } = await supabase.auth.admin.createUser({
        email: 'admin@apex.taxi',
        password: 'ApexAdmin2025!',
        email_confirm: true
      })

      if (createError) {
        throw new Error(`Failed to create admin: ${createError.message}`)
      }

      // Add role
      await supabase.from('user_roles').insert({
        user_id: newAdmin.user.id,
        role: 'platform_admin',
        company_id: null
      })

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Admin user created',
          credentials: { email: 'admin@apex.taxi', password: 'ApexAdmin2025!' }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Update password for existing admin
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      adminRole.user_id,
      { password: 'ApexAdmin2025!' }
    )

    if (updateError) {
      throw new Error(`Failed to update password: ${updateError.message}`)
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Admin password reset successfully',
        credentials: { email: 'admin@apex.taxi', password: 'ApexAdmin2025!' }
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
