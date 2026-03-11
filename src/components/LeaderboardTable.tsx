import { useEffect, useState } from 'react'
import { getLeaderboard, subscribeToLeaderboard } from '../lib/leaderboard'
import { useAuth } from '../context/AuthContext'
import type { LeaderboardRow } from '../lib/database.types'

export function LeaderboardTable() {
  const { user } = useAuth()
  const [rows, setRows] = useState<LeaderboardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      const data = await getLeaderboard()
      setRows(data)
    } catch (e) {
      setError('Failed to load leaderboard.')
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    const unsubscribe = subscribeToLeaderboard(() => load())
    return unsubscribe
  }, [])

  if (loading) return <p className="text-gray-500 text-sm py-4">Loading leaderboard…</p>
  if (error) return <p className="text-red-600 text-sm py-4">{error}</p>
  if (rows.length === 0) return <p className="text-gray-500 text-sm py-4">No data yet.</p>

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
          <tr>
            <th className="px-4 py-3 text-left w-10">#</th>
            <th className="px-4 py-3 text-left">RSM</th>
            <th className="px-4 py-3 text-left hidden sm:table-cell">Territory</th>
            <th className="px-4 py-3 text-right font-bold text-brand-green-dark">Total</th>
            <th className="px-4 py-3 text-right hidden md:table-cell">Ph 1</th>
            <th className="px-4 py-3 text-right hidden md:table-cell">Ph 2</th>
            <th className="px-4 py-3 text-right hidden md:table-cell">Ph 3</th>
            <th className="px-4 py-3 text-right hidden lg:table-cell">Workshops</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row, i) => {
            const isMe = user?.user_id === row.user_id
            const rankStyle = [
              'font-bold text-yellow-500',   // 1st — gold
              'font-bold text-gray-400',     // 2nd — silver
              'font-bold text-amber-600',    // 3rd — bronze
            ][i] ?? 'text-gray-400'
            return (
              <tr
                key={row.user_id}
                className={isMe ? 'bg-brand-green/10 font-semibold' : 'bg-white hover:bg-gray-50'}
              >
                <td className={`px-4 py-3 ${rankStyle}`}>{i + 1}</td>
                <td className="px-4 py-3">
                  {row.name}
                  {isMe && (
                    <span className="ml-2 text-xs bg-brand-green text-white px-1.5 py-0.5 rounded">
                      You
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                  {row.territory ?? '—'}
                </td>
                <td className="px-4 py-3 text-right text-brand-green-dark font-bold text-base">
                  {row.total_points}
                </td>
                <td className="px-4 py-3 text-right text-gray-600 hidden md:table-cell">
                  {row.phase1_points}
                </td>
                <td className="px-4 py-3 text-right text-gray-600 hidden md:table-cell">
                  {row.phase2_points}
                </td>
                <td className="px-4 py-3 text-right text-gray-600 hidden md:table-cell">
                  {row.phase3_points}
                </td>
                <td className="px-4 py-3 text-right text-gray-600 hidden lg:table-cell">
                  {row.qualified_workshops}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
