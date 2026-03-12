import { supabase } from './supabase'
import type { Grower } from './database.types'

/** Fetch growers for a given retailer. */
export async function getGrowersByRetailer(retailerId: string): Promise<Grower[]> {
  const { data, error } = await supabase
    .from('growers')
    .select('*')
    .eq('retailer_id', retailerId)
    .order('grower_name')

  if (error) throw error
  return data as Grower[]
}

/** Fetch growers for a retailer with the creator's name joined.
 *  Falls back to the RSM from any trial that uses this grower
 *  when created_by is null (growers created before migration 011).
 */
export async function getGrowersByRetailerWithCreator(retailerId: string): Promise<(Grower & { creator_name: string | null })[]> {
  const { data, error } = await supabase
    .from('growers')
    .select(`
      *,
      users!growers_created_by_fkey (name),
      trials (users!trials_assigned_rsm_id_fkey (name))
    `)
    .eq('retailer_id', retailerId)
    .order('grower_name')

  if (error) throw error
  return (data ?? []).map((row: any) => {
    const directName: string | null = row.users?.name ?? null
    // trials is an array; pick the first RSM name as fallback
    const trialRsm: string | null = Array.isArray(row.trials) && row.trials.length > 0
      ? (row.trials[0].users?.name ?? null)
      : null
    return {
      ...row,
      creator_name: directName ?? trialRsm,
    }
  })
}

export async function createGrower(
  input: Pick<Grower, 'grower_name' | 'farm_name' | 'contact_phone' | 'contact_email' | 'retailer_id' | 'created_by'>,
): Promise<Grower> {
  const { data, error } = await supabase
    .from('growers')
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as Grower
}
