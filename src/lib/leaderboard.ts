import { supabase } from './supabase'
import type { LeaderboardRow } from './database.types'

export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase
    .from('leaderboard')
    .select('*')

  if (error) throw error
  return data as LeaderboardRow[]
}

/**
 * Subscribe to real-time leaderboard updates.
 * Calls `onUpdate` whenever a new points_ledger row is inserted.
 * Returns a cleanup function.
 */
export function subscribeToLeaderboard(onUpdate: () => void): () => void {
  const channel = supabase
    .channel('leaderboard-updates')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'points_ledger' },
      () => onUpdate(),
    )
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}
