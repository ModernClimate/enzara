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

export async function createGrower(
  input: Pick<Grower, 'grower_name' | 'farm_name' | 'contact_phone' | 'contact_email' | 'retailer_id'>,
): Promise<Grower> {
  const { data, error } = await supabase
    .from('growers')
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as Grower
}
