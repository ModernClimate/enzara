import { supabase } from './supabase'
import type { Phase3Workshop } from './database.types'

export interface Phase3Form {
  workshop_date: string | null
  rsm_present: boolean
  fsa_present: boolean
  retail_specialist_present: boolean
  grower_present: boolean
  results_review_complete: boolean
}

export function computePhase3Qualified(form: Phase3Form): boolean {
  return (
    form.workshop_date !== null &&
    form.workshop_date !== '' &&
    form.rsm_present === true &&
    form.grower_present === true &&
    form.results_review_complete === true
  )
}

export async function getPhase3Workshop(trialId: string): Promise<Phase3Workshop | null> {
  const { data, error } = await supabase
    .from('phase3_workshops')
    .select('*')
    .eq('trial_id', trialId)
    .maybeSingle()

  if (error) throw error
  return data as Phase3Workshop | null
}

export async function savePhase3Draft(trialId: string, form: Phase3Form): Promise<void> {
  const { error } = await supabase
    .from('phase3_workshops')
    .upsert(
      {
        trial_id: trialId,
        workshop_date: form.workshop_date || null,
        rsm_present: form.rsm_present,
        fsa_present: form.fsa_present,
        retail_specialist_present: form.retail_specialist_present,
        grower_present: form.grower_present,
        results_review_complete: form.results_review_complete,
        qualified_flag: false,
        submitted_at: null,
      },
      { onConflict: 'trial_id' },
    )

  if (error) throw error
}

/**
 * Submit Phase 3. Computes qualified_flag, sets submitted_at, triggers
 * scoring if qualified, and marks the trial as completed.
 * Returns whether the submission qualified.
 */
export async function submitPhase3(trialId: string, form: Phase3Form): Promise<boolean> {
  const qualified_flag = computePhase3Qualified(form)

  const { error } = await supabase
    .from('phase3_workshops')
    .upsert(
      {
        trial_id: trialId,
        workshop_date: form.workshop_date || null,
        rsm_present: form.rsm_present,
        fsa_present: form.fsa_present,
        retail_specialist_present: form.retail_specialist_present,
        grower_present: form.grower_present,
        results_review_complete: form.results_review_complete,
        qualified_flag,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: 'trial_id' },
    )

  if (error) throw error

  if (qualified_flag) {
    await triggerScoring(trialId, 'phase3')
    await supabase
      .from('trials')
      .update({ status: 'completed' })
      .eq('trial_id', trialId)
  }

  return qualified_flag
}

async function triggerScoring(trialId: string, phase: string): Promise<void> {
  const { error } = await supabase.functions.invoke('score-phase', {
    body: { trial_id: trialId, phase },
  })
  if (error) throw error
}
