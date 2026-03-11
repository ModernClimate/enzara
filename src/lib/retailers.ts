import { supabase } from './supabase'
import type { Retailer } from './database.types'

/** Fetch retailers visible to the current user (RLS handles scoping). */
export async function getRetailers(): Promise<Retailer[]> {
  const { data, error } = await supabase
    .from('retailers')
    .select('*')
    .order('retailer_name')

  if (error) throw error
  return data as Retailer[]
}

export async function createRetailer(
  input: Pick<Retailer, 'retailer_name' | 'location_name' | 'address' | 'state' | 'crop_specialist' | 'assigned_rsm_id'>,
): Promise<Retailer> {
  const { data, error } = await supabase
    .from('retailers')
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as Retailer
}
