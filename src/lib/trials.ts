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

/** Update editable fields on a trial. */
export async function updateTrial(
  trialId: string,
  input: Partial<Pick<Trial, 'field_name' | 'field_location' | 'lat_long' | 'trial_type' | 'application_date' | 'planting_date'>>,
): Promise<Trial> {
  const { data, error } = await supabase
    .from('trials')
    .update(input)
    .eq('trial_id', trialId)
    .select()
    .single()

  if (error) throw error
  return data as Trial
}

/** Fetch a single trial with joined retailer, grower, and phase data. */
export async function getTrialWithDetails(trialId: string) {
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
    .eq('trial_id', trialId)
    .single()

  if (error) throw error
  return data
}

/** Fetch trials with joined retailer, grower, RSM name, and full phase data for admin. */
export async function getTrialsWithDetails() {
  const { data, error } = await supabase
    .from('trials')
    .select(`
      *,
      retailers (retailer_name, location_name),
      growers (grower_name, farm_name),
      users!trials_assigned_rsm_id_fkey (name),
      phase1_submissions (
        qualified_flag, submitted_at,
        retailer_awareness_confirmed, retail_location_confirmed,
        crop_specialist_confirmed, field_location_confirmed,
        application_rate_confirmed, grower_count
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
  return data
}
