import { supabase } from './supabase'
import type { Retailer } from './database.types'

/** Fetch retailers. Pass activeOnly=true (default) to exclude disabled retailers. */
export async function getRetailers(activeOnly = true): Promise<Retailer[]> {
  let query = supabase.from('retailers').select('*').order('retailer_name')
  if (activeOnly) query = query.eq('is_active', true)

  const { data, error } = await query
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

export async function updateRetailer(
  retailerId: string,
  input: Pick<Retailer, 'retailer_name' | 'location_name' | 'address' | 'state' | 'crop_specialist'>,
): Promise<Retailer> {
  const { data, error } = await supabase
    .from('retailers')
    .update(input)
    .eq('retailer_id', retailerId)
    .select()
    .single()

  if (error) throw error
  return data as Retailer
}

export async function setRetailerActive(retailerId: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from('retailers')
    .update({ is_active: isActive })
    .eq('retailer_id', retailerId)

  if (error) throw error
}

export async function deleteRetailer(retailerId: string): Promise<void> {
  const { error } = await supabase
    .from('retailers')
    .delete()
    .eq('retailer_id', retailerId)

  if (error) throw error
}
