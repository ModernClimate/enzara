import { supabase } from './supabase'
import type { Phase1Submission } from './database.types'

export interface Phase1Form {
  retailer_awareness_confirmed: boolean
  retail_location_confirmed: boolean
  crop_specialist_confirmed: boolean
  field_location_confirmed: boolean
  application_rate_confirmed: boolean
  grower_count: number
}

export function computePhase1Qualified(form: Phase1Form): boolean {
  return (
    form.retailer_awareness_confirmed &&
    form.retail_location_confirmed &&
    form.crop_specialist_confirmed &&
    form.field_location_confirmed &&
    form.application_rate_confirmed &&
    form.grower_count >= 1
  )
}

/** Fetch the current phase1 submission for a trial (may be a draft). */
export async function getPhase1Submission(trialId: string): Promise<Phase1Submission | null> {
  const { data, error } = await supabase
    .from('phase1_submissions')
    .select('*')
    .eq('trial_id', trialId)
    .maybeSingle()

  if (error) throw error
  return data as Phase1Submission | null
}

/** Save draft — upserts without setting submitted_at. */
export async function savePhase1Draft(trialId: string, form: Phase1Form): Promise<void> {
  const { error } = await supabase
    .from('phase1_submissions')
    .upsert({
      trial_id: trialId,
      ...form,
      qualified_flag: false,
      submitted_at: null,
    }, { onConflict: 'trial_id' })

  if (error) throw error
}

/**
 * Submit Phase 1 form. Computes qualified_flag, sets submitted_at,
 * and triggers scoring via the Edge Function if qualified.
 * Returns whether the submission qualified.
 */
export async function submitPhase1(trialId: string, form: Phase1Form): Promise<boolean> {
  const qualified_flag = computePhase1Qualified(form)

  const { error } = await supabase
    .from('phase1_submissions')
    .upsert({
      trial_id: trialId,
      ...form,
      qualified_flag,
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'trial_id' })

  if (error) throw error

  if (qualified_flag) {
    await triggerScoring(trialId, 'phase1')
  }

  return qualified_flag
}

async function triggerScoring(trialId: string, phase: string): Promise<void> {
  const { error } = await supabase.functions.invoke('score-phase', {
    body: { trial_id: trialId, phase },
  })
  if (error) throw error
}
