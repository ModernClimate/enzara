// Manually maintained types that mirror the Supabase schema.
// Run `supabase gen types typescript` to auto-generate these once the project is linked.

export type UserRole = 'rsm' | 'admin'
export type TrialStatus = 'active' | 'completed' | 'cancelled'
export type Phase = 'phase1' | 'phase2' | 'phase3'

export interface AppUser {
  user_id: string
  name: string
  email: string
  role: UserRole
  territory: string | null
  status: 'active' | 'inactive'
  created_at: string
}

export interface Retailer {
  retailer_id: string
  retailer_name: string
  location_name: string | null
  address: string | null
  state: string | null
  crop_specialist: string | null
  assigned_rsm_id: string | null
  assigned_fsa_id: string | null
  is_active: boolean
  created_at: string
}

export interface Grower {
  grower_id: string
  grower_name: string
  farm_name: string | null
  contact_phone: string | null
  contact_email: string | null
  retailer_id: string | null
  created_by: string | null
  created_at: string
}

export interface Trial {
  trial_id: string
  retailer_id: string | null
  grower_id: string | null
  assigned_rsm_id: string | null
  assigned_fsa_id: string | null
  field_name: string | null
  field_location: string | null
  lat_long: string | null
  trial_type: string | null
  application_date: string | null
  planting_date: string | null
  status: TrialStatus
  created_at: string
}

export interface Phase1Submission {
  phase1_id: string
  trial_id: string
  retailer_awareness_confirmed: boolean
  retail_location_confirmed: boolean
  crop_specialist_confirmed: boolean
  field_location_confirmed: boolean
  application_rate_confirmed: boolean
  grower_count: number
  qualified_flag: boolean
  submitted_at: string | null
}

export interface Phase2Submission {
  phase2_id: string
  trial_id: string
  visit1_date: string | null
  visit2_date: string | null
  photo_submission_complete: boolean
  emergence_check_complete: boolean
  stand_count_delta: number | null
  retailer_observation: string | null
  qualified_flag: boolean
  submitted_at: string | null
}

export interface Phase3Workshop {
  workshop_id: string
  trial_id: string
  retailer_id: string | null
  workshop_date: string | null
  rsm_present: boolean
  fsa_present: boolean
  retail_specialist_present: boolean
  grower_present: boolean
  results_review_complete: boolean
  qualified_flag: boolean
  submitted_at: string | null
}

export interface PointsLedger {
  points_id: string
  user_id: string
  trial_id: string
  phase: Phase
  points_awarded: number
  reason: string | null
  awarded_date: string
}

export interface LeaderboardRow {
  user_id: string
  name: string
  territory: string | null
  total_points: number
  phase1_points: number
  phase2_points: number
  phase3_points: number
  qualified_workshops: number
  qualified_trials: number
}

// Placeholder so the typed client compiles without running `supabase gen types`
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = any
