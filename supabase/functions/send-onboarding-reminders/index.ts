import { createClient } from 'npm:@supabase/supabase-js@2'

// This edge function is invoked by pg_cron daily.
// It finds companies that registered 48+ hours ago but have not completed
// onboarding (steps 1-3), and sends a reminder email to each.
// A company only receives ONE reminder (tracked via onboarding_reminder_sent_at).

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing required environment variables')
    return new Response(
      JSON.stringify({ error: 'Server configuration error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  // Find companies that:
  // 1. Were created more than 48 hours ago
  // 2. Have NOT completed onboarding (onboarding_completed_at IS NULL)
  // 3. Have NOT already received a reminder (onboarding_reminder_sent_at IS NULL)
  // 4. Are not internal accounts
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

  const { data: companies, error: fetchError } = await supabase
    .from('companies')
    .select('id, name, contact_email, kbo_number, exploitatievergunning_nummer, onboarding_step')
    .is('onboarding_completed_at', null)
    .is('onboarding_reminder_sent_at', null)
    .or('is_internal.is.null,is_internal.eq.false')
    .lt('created_at', cutoff)
    .limit(50)

  if (fetchError) {
    console.error('Failed to fetch companies for reminders', { error: fetchError })
    return new Response(
      JSON.stringify({ error: 'Failed to fetch companies' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  if (!companies || companies.length === 0) {
    return new Response(
      JSON.stringify({ sent: 0, message: 'No companies need reminders' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  let sentCount = 0

  for (const company of companies) {
    // Determine incomplete steps for this company
    const incompleteSteps: string[] = []

    // Step 1: Company info
    const hasName = company.name && company.name.trim() !== ''
    const hasKbo = company.kbo_number && company.kbo_number.trim() !== ''
    const hasExploitatie = company.exploitatievergunning_nummer && company.exploitatievergunning_nummer.trim() !== ''
    if (!hasName || !hasKbo || !hasExploitatie) {
      incompleteSteps.push('Bedrijfsgegevens vervolledigen (naam, KBO, exploitatievergunning)')
    }

    // Step 2: Subscription - check via edge function would be complex, check plan selection instead
    const { data: subCheck } = await supabase
      .from('companies')
      .select('selected_plan_id')
      .eq('id', company.id)
      .maybeSingle()
    if (!subCheck?.selected_plan_id) {
      incompleteSteps.push('Abonnement activeren')
    }

    // Step 3: Fleet - vehicles + drivers with login
    const { count: vehicleCount } = await supabase
      .from('vehicles')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', company.id)

    const { count: driverCount } = await supabase
      .from('drivers')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', company.id)
      .not('user_id', 'is', null)

    if (!vehicleCount || vehicleCount === 0 || !driverCount || driverCount === 0) {
      incompleteSteps.push('Voertuigen en chauffeurs toevoegen')
    }

    if (incompleteSteps.length === 0) {
      // Company might actually be complete — skip
      continue
    }

    // Send reminder email via send-transactional-email
    const { error: sendError } = await supabase.functions.invoke('send-transactional-email', {
      body: {
        templateName: 'onboarding-reminder',
        recipientEmail: company.contact_email,
        idempotencyKey: `onboarding-reminder-${company.id}`,
        templateData: {
          companyName: company.name,
          incompleteSteps,
          loginUrl: 'https://apexritregistratie.lovable.app/manager',
        },
      },
    })

    if (sendError) {
      console.error('Failed to send onboarding reminder', {
        companyId: company.id,
        error: sendError,
      })
      continue
    }

    // Mark reminder as sent
    await supabase
      .from('companies')
      .update({ onboarding_reminder_sent_at: new Date().toISOString() })
      .eq('id', company.id)

    sentCount++
  }

  console.log('Onboarding reminders processed', { checked: companies.length, sent: sentCount })

  return new Response(
    JSON.stringify({ sent: sentCount, checked: companies.length }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
})
