import { supabase } from './supabase'
import { getPhotoCount } from './assets'
import type { Phase2Submission } from './database.types'

export interface Phase2Form {
  visit1_date: string | null
  visit2_date: string | null
  stand_count_delta: number | null
  retailer_observation: string
  emergence_check_complete: boolean
}

export function computePhase2Qualified(form: Phase2Form, photoCount: number): boolean {
  return (
    form.visit1_date !== null &&
    form.visit1_date !== '' &&
    form.visit2_date !== null &&
    form.visit2_date !== '' &&
    form.emergence_check_complete === true &&
    photoCount >= 1
  )
}

export async function getPhase2Submission(trialId: string): Promise<Phase2Submission | null> {
  const { data, error } = await supabase
    .from('phase2_submissions')
    .select('*')
    .eq('trial_id', trialId)
    .maybeSingle()

  if (error) throw error
  return data as Phase2Submission | null
}

/** Initialise an empty phase2 draft row when the RSM first opens Phase 2. */
export async function ensurePhase2Draft(trialId: string): Promise<void> {
  await supabase
    .from('phase2_submissions')
    .upsert({ trial_id: trialId, submitted_at: null }, { onConflict: 'trial_id', ignoreDuplicates: true })
}

export async function savePhase2Draft(trialId: string, form: Phase2Form): Promise<void> {
  const { error } = await supabase
    .from('phase2_submissions')
    .upsert(
      {
        trial_id: trialId,
        visit1_date: form.visit1_date || null,
        visit2_date: form.visit2_date || null,
        stand_count_delta: form.stand_count_delta,
        retailer_observation: form.retailer_observation,
        emergence_check_complete: form.emergence_check_complete,
        qualified_flag: false,
        submitted_at: null,
      },
      { onConflict: 'trial_id' },
    )

  if (error) throw error
}

/**
 * Syncs photo_submission_complete based on actual asset count, then submits.
 * Returns whether the submission qualified.
 */
export async function submitPhase2(trialId: string, form: Phase2Form): Promise<boolean> {
  const photoCount = await getPhotoCount(trialId, 'phase2')
  const qualified_flag = computePhase2Qualified(form, photoCount)

  const { error } = await supabase
    .from('phase2_submissions')
    .upsert(
      {
        trial_id: trialId,
        visit1_date: form.visit1_date || null,
        visit2_date: form.visit2_date || null,
        stand_count_delta: form.stand_count_delta,
        retailer_observation: form.retailer_observation,
        emergence_check_complete: form.emergence_check_complete,
        photo_submission_complete: photoCount > 0,
        qualified_flag,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: 'trial_id' },
    )

  if (error) throw error

  if (qualified_flag) {
    await triggerScoring(trialId, 'phase2')
  }

  return qualified_flag
}

/** After upload/delete: keep photo_submission_complete in sync with actual asset count. */
export async function syncPhotoFlag(trialId: string): Promise<void> {
  const count = await getPhotoCount(trialId, 'phase2')
  await supabase
    .from('phase2_submissions')
    .update({ photo_submission_complete: count > 0 })
    .eq('trial_id', trialId)
}

async function triggerScoring(trialId: string, phase: string): Promise<void> {
  const { error } = await supabase.functions.invoke('score-phase', {
    body: { trial_id: trialId, phase },
  })
  if (error) throw error
}
