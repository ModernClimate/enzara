// export-report Edge Function
// Admin-only. Returns a CSV of all trials with phase data joined.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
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
        trial_id, field_name, field_location, trial_type, status,
        application_date, planting_date,
        retailers (retailer_name, location_name),
        growers (grower_name, farm_name),
        users!assigned_rsm_id (name, territory),
        phase1_submissions (qualified_flag, grower_count, submitted_at),
        phase2_submissions (qualified_flag, stand_count_delta, submitted_at),
        phase3_workshops (qualified_flag, workshop_date, submitted_at)
      `)

    if (error) throw error

    const headers = [
      'Trial ID', 'RSM', 'Territory', 'Retailer', 'Grower', 'Farm',
      'Field', 'Location', 'Trial Type', 'Status',
      'Application Date', 'Planting Date',
      'P1 Qualified', 'P1 Grower Count', 'P1 Submit Date',
      'P2 Qualified', 'P2 Stand Count Delta', 'P2 Submit Date',
      'P3 Qualified', 'P3 Workshop Date', 'P3 Submit Date',
    ]

    const rows = (trials ?? []).map((t: any) => [
      t.trial_id,
      t.users?.name ?? '',
      t.users?.territory ?? '',
      t.retailers?.retailer_name ?? '',
      t.growers?.grower_name ?? '',
      t.growers?.farm_name ?? '',
      t.field_name ?? '',
      t.field_location ?? '',
      t.trial_type ?? '',
      t.status ?? '',
      t.application_date ?? '',
      t.planting_date ?? '',
      t.phase1_submissions?.qualified_flag ?? false,
      t.phase1_submissions?.grower_count ?? 0,
      t.phase1_submissions?.submitted_at ?? '',
      t.phase2_submissions?.qualified_flag ?? false,
      t.phase2_submissions?.stand_count_delta ?? '',
      t.phase2_submissions?.submitted_at ?? '',
      t.phase3_workshops?.qualified_flag ?? false,
      t.phase3_workshops?.workshop_date ?? '',
      t.phase3_workshops?.submitted_at ?? '',
    ])

    const csv = [headers, ...rows]
      .map((row) => row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="enzara-report.csv"',
      },
    })
  } catch (err) {
    console.error('export-report error:', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
