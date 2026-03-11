import { supabase } from './supabase'
import type { Trial } from './database.types'

export interface TrialForm {
  retailer_id: string
  grower_id: string
  field_name: string
  field_location: string
  lat_long?: string
  trial_type: string
  application_date?: string
  planting_date?: string
}

/** Create a new trial and initialize an empty phase1_submissions row. */
export async function createTrial(form: TrialForm, rsmId: string): Promise<Trial> {
  const { data, error } = await supabase
    .from('trials')
    .insert({
      ...form,
      assigned_rsm_id: rsmId,
      status: 'active',
    })
    .select()
    .single()

  if (error) throw error
  const trial = data as Trial

  // Create the empty phase1 draft row immediately so the RSM can save progress
  await supabase.from('phase1_submissions').insert({
    trial_id: trial.trial_id,
    submitted_at: null,
  })

  return trial
}

/** Fetch all trials visible to the current user (RLS scopes to their own). */
export async function getTrials(): Promise<Trial[]> {
  const { data, error } = await supabase
    .from('trials')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return data as Trial[]
}

/** Fetch a single trial by ID. */
export async function getTrial(trialId: string): Promise<Trial> {
  const { data, error } = await supabase
    .from('trials')
    .select('*')
    .eq('trial_id', trialId)
    .single()

  if (error) throw error
  return data as Trial
}

/** Fetch trials with joined retailer and grower names for display. */
export async function getTrialsWithDetails() {
  const { data, error } = await supabase
    .from('trials')
    .select(`
      *,
      retailers (retailer_name, location_name),
      growers (grower_name, farm_name),
      phase1_submissions (qualified_flag, submitted_at),
      phase2_submissions (qualified_flag, submitted_at),
      phase3_workshops (qualified_flag)
    `)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}
