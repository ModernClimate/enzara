// score-phase Edge Function
// Called after a phase's qualified_flag is set to true.
// Inserts a points row into points_ledger if one doesn't already exist.
// Runs with service_role key so it can bypass RLS.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const POINTS_MAP: Record<string, number> = {
  phase1: 10,
  phase2: 10,
  phase3: 50,
}

Deno.serve(async (req) => {
  try {
    const { trial_id, phase } = await req.json() as { trial_id: string; phase: string }

    if (!trial_id || !phase) {
      return new Response(JSON.stringify({ error: 'trial_id and phase are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const points_awarded = POINTS_MAP[phase]
    if (!points_awarded) {
      return new Response(JSON.stringify({ error: `Unknown phase: ${phase}` }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Find the RSM assigned to this trial
    const { data: trial, error: trialError } = await supabase
      .from('trials')
      .select('assigned_rsm_id')
      .eq('trial_id', trial_id)
      .single()

    if (trialError || !trial) {
      return new Response(JSON.stringify({ error: 'Trial not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const user_id = trial.assigned_rsm_id

    // Check if points already awarded for this (user, trial, phase)
    const { data: existing } = await supabase
      .from('points_ledger')
      .select('points_id')
      .eq('user_id', user_id)
      .eq('trial_id', trial_id)
      .eq('phase', phase)
      .maybeSingle()

    if (existing) {
      return new Response(JSON.stringify({ message: 'Points already awarded', skipped: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Insert the points row
    const { error: insertError } = await supabase
      .from('points_ledger')
      .insert({
        user_id,
        trial_id,
        phase,
        points_awarded,
        reason: `Qualified ${phase} submission`,
      })

    if (insertError) {
      // Handle unique constraint race condition gracefully
      if (insertError.code === '23505') {
        return new Response(JSON.stringify({ message: 'Points already awarded', skipped: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      throw insertError
    }

    return new Response(JSON.stringify({ success: true, points_awarded }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('score-phase error:', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
