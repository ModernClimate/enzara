// export-report Edge Function
// Admin-only. Returns a CSV of all trials with phase data joined.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Verify caller is admin
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user } } = await supabase.auth.getUser(token)
    if (!user) {
      return new Response('Unauthorized', { status: 401 })
    }

    const { data: profile } = await supabase
      .from('users')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'admin') {
      return new Response('Forbidden', { status: 403 })
    }

    const { data: trials, error } = await supabase
      .from('trials')
      .select(`
        trial_id, field_name, field_location, lat_long,
        trial_type, status, application_date, planting_date,
        retailers (retailer_name, location_name, address, state, crop_specialist),
        growers (grower_name, farm_name, contact_phone, contact_email),
        users!trials_assigned_rsm_id_fkey (name, territory),
        phase1_submissions (
          qualified_flag, submitted_at, grower_count,
          retailer_awareness_confirmed, retail_location_confirmed,
          crop_specialist_confirmed, field_location_confirmed,
          application_rate_confirmed
        ),
        phase2_submissions (
          qualified_flag, submitted_at,
          visit1_date, visit2_date,
          photo_submission_complete, emergence_check_complete,
          stand_count_delta, retailer_observation
        ),
        phase3_workshops (
          qualified_flag, workshop_date,
          rsm_present, fsa_present, retail_specialist_present,
          grower_present, results_review_complete
        )
      `)
      .order('created_at', { ascending: false })

    if (error) throw error

    const headers = [
      // Trial
      'Trial ID', 'RSM', 'Territory',
      'Retailer', 'Retailer Location', 'Retailer Address', 'Retailer State', 'Crop Specialist',
      'Grower', 'Farm', 'Grower Phone', 'Grower Email',
      'Field Name', 'Field Location', 'Lat/Long',
      'Trial Type', 'Status', 'Application Date', 'Planting Date',
      // Phase 1
      'P1 Submitted', 'P1 Qualified',
      'P1 Retailer Awareness', 'P1 Retail Location', 'P1 Crop Specialist',
      'P1 Field Location', 'P1 Application Rate', 'P1 Grower Count',
      // Phase 2
      'P2 Submitted', 'P2 Qualified',
      'P2 Visit 1 Date', 'P2 Visit 2 Date',
      'P2 Photos Complete', 'P2 Emergence Check',
      'P2 Stand Count Delta', 'P2 Retailer Observation',
      // Phase 3
      'P3 Qualified', 'P3 Workshop Date',
      'P3 RSM Present', 'P3 FSA Present', 'P3 Retail Specialist Present',
      'P3 Grower Present', 'P3 Results Review Complete',
    ]

    const bool = (v: boolean | null | undefined) => v === true ? 'Yes' : v === false ? 'No' : ''

    const rows = (trials ?? []).map((t: any) => [
      t.trial_id,
      t.users?.name ?? '',
      t.users?.territory ?? '',
      t.retailers?.retailer_name ?? '',
      t.retailers?.location_name ?? '',
      t.retailers?.address ?? '',
      t.retailers?.state ?? '',
      t.retailers?.crop_specialist ?? '',
      t.growers?.grower_name ?? '',
      t.growers?.farm_name ?? '',
      t.growers?.contact_phone ?? '',
      t.growers?.contact_email ?? '',
      t.field_name ?? '',
      t.field_location ?? '',
      t.lat_long ?? '',
      t.trial_type ?? '',
      t.status ?? '',
      t.application_date ?? '',
      t.planting_date ?? '',
      // Phase 1
      t.phase1_submissions?.submitted_at ? new Date(t.phase1_submissions.submitted_at).toLocaleDateString() : '',
      bool(t.phase1_submissions?.qualified_flag),
      bool(t.phase1_submissions?.retailer_awareness_confirmed),
      bool(t.phase1_submissions?.retail_location_confirmed),
      bool(t.phase1_submissions?.crop_specialist_confirmed),
      bool(t.phase1_submissions?.field_location_confirmed),
      bool(t.phase1_submissions?.application_rate_confirmed),
      t.phase1_submissions?.grower_count ?? '',
      // Phase 2
      t.phase2_submissions?.submitted_at ? new Date(t.phase2_submissions.submitted_at).toLocaleDateString() : '',
      bool(t.phase2_submissions?.qualified_flag),
      t.phase2_submissions?.visit1_date ?? '',
      t.phase2_submissions?.visit2_date ?? '',
      bool(t.phase2_submissions?.photo_submission_complete),
      bool(t.phase2_submissions?.emergence_check_complete),
      t.phase2_submissions?.stand_count_delta ?? '',
      t.phase2_submissions?.retailer_observation ?? '',
      // Phase 3
      bool(t.phase3_workshops?.qualified_flag),
      t.phase3_workshops?.workshop_date ?? '',
      bool(t.phase3_workshops?.rsm_present),
      bool(t.phase3_workshops?.fsa_present),
      bool(t.phase3_workshops?.retail_specialist_present),
      bool(t.phase3_workshops?.grower_present),
      bool(t.phase3_workshops?.results_review_complete),
    ])

    const csv = [headers, ...rows]
      .map((row) => row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    return new Response(csv, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="enzara-report.csv"',
      },
    })
  } catch (err) {
    console.error('export-report error:', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
