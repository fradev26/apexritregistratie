import { requireCronSecret } from '../_shared/auth.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

// Unified customer reminder cron.
// Runs daily and sends ONE shared sequence of reminders per company:
//   stage 1 = 24h after signup
//   stage 2 = 3 days after signup
//   stage 3 = 7 days after signup
//
// For each due company we decide WHICH email to send:
//   - onboarding incomplete (steps 1-3 not done) → 'onboarding-reminder'
//   - onboarding complete + api_status != 'full'  → 'api-setup-help'
//   - api_status === 'full'                       → no email, skip entirely
//
// One shared `reminder_stage` counter on `companies` ensures no overlap
// or duplicate sends across the two reminder types.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function targetStageForAge(createdAt: string): number {
  const ageMs = Date.now() - new Date(createdAt).getTime()
  const hours = ageMs / (1000 * 60 * 60)
  if (hours >= 7 * 24) return 3
  if (hours >= 3 * 24) return 2
  if (hours >= 24) return 1
  return 0
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  {
    const gate = createClient(supabaseUrl!, supabaseServiceKey!)
    const denied = await requireCronSecret(req, gate as any, corsHeaders)
    if (denied) return denied
  }
  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing required environment variables')
    return new Response(
      JSON.stringify({ error: 'Server configuration error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  // Pull candidates: companies older than 24h, less than 3 reminders sent,
  // not internal. We filter for api_status='full' in code below.
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const { data: companies, error: fetchError } = await supabase
    .from('companies')
    .select('id, name, contact_email, kbo_number, exploitatievergunning_nummer, created_at, onboarding_completed_at, reminder_stage')
    .or('is_internal.is.null,is_internal.eq.false')
    .eq('is_demo', false)
    .lt('created_at', cutoff)
    .lt('reminder_stage', 3)
    .limit(100)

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
  let skippedFullApi = 0
  let skippedNothingToSay = 0

  for (const company of companies) {
    const targetStage = targetStageForAge(company.created_at)
    const currentStage = company.reminder_stage ?? 0

    if (targetStage <= currentStage) continue

    // === Determine api_status (safety net even with query filter) ===
    const { data: cred } = await supabase
      .from('company_api_credentials')
      .select('environment, test_phase_completed_at')
      .eq('company_id', company.id)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .maybeSingle()

    let apiStatus: 'full' | 'partial' | 'none' = 'none'
    if (cred) {
      if (
        cred.environment === 'production' &&
        cred.test_phase_completed_at
      ) {
        const { count: ridesCount } = await supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
        apiStatus = (ridesCount && ridesCount > 0) ? 'full' : 'partial'
      } else {
        apiStatus = 'partial'
      }
    }

    if (apiStatus === 'full') {
      skippedFullApi++
      continue
    }

    // === Determine onboarding completeness (steps 1-3) ===
    const hasName = company.name && company.name.trim() !== ''
    const hasKbo = company.kbo_number && company.kbo_number.trim() !== ''
    const hasExploitatie = company.exploitatievergunning_nummer && company.exploitatievergunning_nummer.trim() !== ''

    const { data: subCheck } = await supabase
      .from('companies')
      .select('selected_plan_id')
      .eq('id', company.id)
      .maybeSingle()
    const hasPlan = !!subCheck?.selected_plan_id

    const { count: vehicleCount } = await supabase
      .from('vehicles')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', company.id)

    const { count: driverCount } = await supabase
      .from('drivers')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', company.id)
      .not('user_id', 'is', null)

    const onboardingIncomplete =
      !hasName || !hasKbo || !hasExploitatie ||
      !hasPlan ||
      !vehicleCount || vehicleCount === 0 ||
      !driverCount || driverCount === 0

    let templateName: string
    let templateData: Record<string, any>

    if (onboardingIncomplete) {
      const incompleteSteps: string[] = []
      if (!hasName || !hasKbo || !hasExploitatie) {
        incompleteSteps.push('Bedrijfsgegevens vervolledigen (naam, KBO, exploitatievergunning)')
      }
      if (!hasPlan) incompleteSteps.push('Abonnement activeren')
      if (!vehicleCount || vehicleCount === 0 || !driverCount || driverCount === 0) {
        incompleteSteps.push('Voertuigen en chauffeurs toevoegen')
      }
      templateName = 'onboarding-reminder'
      templateData = {
        companyName: company.name,
        incompleteSteps,
        loginUrl: 'https://apexritregistratie.lovable.app/manager',
      }
    } else {
      // Onboarding done but API not full → API help reminder
      templateName = 'api-setup-help'
      templateData = {
        companyName: company.name,
        stage: targetStage,
        dashboardUrl: 'https://apexritregistratie.lovable.app/manager',
        supportEmail: 'support@frades.be',
      }
    }

    if (!templateName) {
      skippedNothingToSay++
      continue
    }

    const { error: sendError } = await supabase.functions.invoke('send-transactional-email', {
      body: {
        templateName,
        recipientEmail: company.contact_email,
        idempotencyKey: `reminder-${company.id}-stage${targetStage}`,
        templateData,
      },
    })

    if (sendError) {
      console.error('Failed to send reminder', {
        companyId: company.id,
        templateName,
        stage: targetStage,
        error: sendError,
      })
      continue
    }

    const updatePayload: Record<string, any> = {
      reminder_stage: targetStage,
      reminder_last_sent_at: new Date().toISOString(),
    }
    // Keep historical onboarding_reminder_sent_at populated on first onboarding mail
    if (templateName === 'onboarding-reminder' && currentStage === 0) {
      updatePayload.onboarding_reminder_sent_at = new Date().toISOString()
    }

    await supabase
      .from('companies')
      .update(updatePayload)
      .eq('id', company.id)

    sentCount++
  }

  console.log('Customer reminders processed', {
    checked: companies.length,
    sent: sentCount,
    skipped_full_api: skippedFullApi,
    skipped_nothing_to_say: skippedNothingToSay,
  })

  return new Response(
    JSON.stringify({
      sent: sentCount,
      checked: companies.length,
      skipped_full_api: skippedFullApi,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
})
