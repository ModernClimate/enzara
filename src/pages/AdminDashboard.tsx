import { useEffect, useState } from 'react'
import { getTrialsWithDetails } from '../lib/trials'
import { LeaderboardTable } from '../components/LeaderboardTable'
import { supabase } from '../lib/supabase'

type TrialRow = Awaited<ReturnType<typeof getTrialsWithDetails>>[number]

export function AdminDashboard() {
  const [trials, setTrials] = useState<TrialRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'trials' | 'leaderboard'>('trials')
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-report`,
        { headers: { Authorization: `Bearer ${session?.access_token}` } },
      )
      if (!res.ok) throw new Error(await res.text())
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'enzara-report.csv'
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      console.error('Export failed:', e)
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    getTrialsWithDetails()
      .then(setTrials)
      .catch(() => setError('Failed to load trials.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">All trials across all RSMs</p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-gray-200">
        {(['trials', 'leaderboard'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${
              tab === t
                ? 'border-brand-green text-brand-green'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'leaderboard' && <LeaderboardTable />}

      {tab === 'trials' && (
        <>
          {loading && <p className="text-gray-500 text-sm">Loading…</p>}
          {error && <p className="text-red-600 text-sm">{error}</p>}

          {!loading && trials.length === 0 && (
            <p className="text-gray-400 text-sm">No trials found.</p>
          )}

          {!loading && trials.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3 text-left">Field</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">Retailer</th>
                    <th className="px-4 py-3 text-left hidden md:table-cell">Grower</th>
                    <th className="px-4 py-3 text-center">Ph 1</th>
                    <th className="px-4 py-3 text-center">Ph 2</th>
                    <th className="px-4 py-3 text-center">Ph 3</th>
                    <th className="px-4 py-3 text-left hidden lg:table-cell">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {trials.map((trial) => {
                    const p1 = (trial as any).phase1_submissions
                    const p2 = (trial as any).phase2_submissions
                    const p3 = (trial as any).phase3_workshops
                    const retailer = (trial as any).retailers
                    const grower = (trial as any).growers

                    return (
                      <tr key={trial.trial_id} className="bg-white hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {trial.field_name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                          {retailer?.retailer_name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-500 hidden md:table-cell">
                          {grower?.grower_name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <QualBadge val={p1?.qualified_flag} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <QualBadge val={p2?.qualified_flag} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <QualBadge val={p3?.qualified_flag} />
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                            trial.status === 'active'
                              ? 'bg-green-50 text-green-700'
                              : trial.status === 'completed'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-gray-100 text-gray-500'
                          }`}>
                            {trial.status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function QualBadge({ val }: { val: boolean | null | undefined }) {
  if (val === true) return <span className="text-green-600 font-bold">✓</span>
  if (val === false) return <span className="text-gray-400">–</span>
  return <span className="text-gray-300">·</span>
}
