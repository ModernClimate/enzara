import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getTrialsWithDetails } from '../lib/trials'
import { useAuth } from '../context/AuthContext'

type TrialRow = Awaited<ReturnType<typeof getTrialsWithDetails>>[number]

function phaseStatus(trial: TrialRow) {
  const p1 = (trial as any).phase1_submissions
  const p2 = (trial as any).phase2_submissions
  const p3 = (trial as any).phase3_workshops
  return {
    phase1: p1 ? (p1.submitted_at ? (p1.qualified_flag ? 'qualified' : 'submitted') : 'draft') : 'not_started',
    phase2: p2 ? (p2.submitted_at ? (p2.qualified_flag ? 'qualified' : 'submitted') : 'draft') : 'not_started',
    phase3: p3 ? (p3.qualified_flag ? 'qualified' : 'draft') : 'not_started',
  }
}

const statusBadge: Record<string, string> = {
  qualified: 'bg-green-100 text-green-700',
  submitted: 'bg-blue-100 text-blue-700',
  draft: 'bg-yellow-100 text-yellow-700',
  not_started: 'bg-gray-100 text-gray-500',
}

const statusLabel: Record<string, string> = {
  qualified: 'Qualified',
  submitted: 'Submitted',
  draft: 'Draft',
  not_started: '—',
}

export function RSMDashboard() {
  const { user } = useAuth()
  const [trials, setTrials] = useState<TrialRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(false)
      setError('Request timed out. Check your Supabase project is active and your .env credentials are correct.')
    }, 8000)

    getTrialsWithDetails()
      .then(setTrials)
      .catch((e) => {
        console.error('getTrialsWithDetails error:', e)
        setError(`Failed to load trials: ${e?.message ?? e}`)
      })
      .finally(() => {
        clearTimeout(timeout)
        setLoading(false)
      })

    return () => clearTimeout(timeout)
  }, [])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Trials</h1>
          <p className="text-sm text-gray-500 mt-0.5">Welcome back, {user?.name}</p>
        </div>
        <Link
          to="/trials/new"
          className="bg-brand-green text-white px-4 py-2.5 rounded-lg font-medium text-sm hover:bg-brand-green-dark transition-colors"
        >
          + New Trial
        </Link>
      </div>

      {loading && <p className="text-gray-500 text-sm">Loading trials…</p>}
      {error && <p className="text-red-600 text-sm">{error}</p>}

      {!loading && !error && trials.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300">
          <p className="text-gray-400 text-sm mb-3">No trials yet</p>
          <Link
            to="/trials/new"
            className="inline-block bg-brand-green text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-brand-green-dark transition-colors"
          >
            Create your first trial
          </Link>
        </div>
      )}

      {!loading && trials.length > 0 && (
        <div className="space-y-3">
          {trials.map((trial) => {
            const status = phaseStatus(trial)
            const retailer = (trial as any).retailers
            const grower = (trial as any).growers

            return (
              <div
                key={trial.trial_id}
                className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-gray-900 truncate">
                      {trial.field_name ?? 'Unnamed Field'}
                    </h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {retailer?.retailer_name ?? 'No retailer'} &middot;{' '}
                      {grower?.grower_name ?? 'No grower'}
                    </p>
                    {trial.field_location && (
                      <p className="text-xs text-gray-400 mt-0.5">{trial.field_location}</p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 text-xs px-2 py-1 rounded-full font-medium ${
                      trial.status === 'active'
                        ? 'bg-green-50 text-green-700'
                        : trial.status === 'completed'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {trial.status}
                  </span>
                </div>

                {/* Phase progress */}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {(['phase1', 'phase2', 'phase3'] as const).map((p) => (
                    <span
                      key={p}
                      className={`px-2 py-1 rounded-full font-medium ${statusBadge[status[p]]}`}
                    >
                      {p === 'phase1' ? 'Ph 1' : p === 'phase2' ? 'Ph 2' : 'Ph 3'}:{' '}
                      {statusLabel[status[p]]}
                    </span>
                  ))}
                </div>

                {/* Action links */}
                <div className="mt-3 flex flex-wrap gap-3">
                  <Link
                    to={`/trials/${trial.trial_id}/phase1`}
                    className="text-sm text-brand-green hover:underline font-medium"
                  >
                    {status.phase1 === 'not_started' ? 'Start Phase 1' : 'Phase 1'}
                  </Link>
                  {status.phase1 === 'qualified' && (
                    <Link
                      to={`/trials/${trial.trial_id}/phase2`}
                      className="text-sm text-brand-green hover:underline font-medium"
                    >
                      {status.phase2 === 'not_started' ? 'Start Phase 2' : 'Phase 2'}
                    </Link>
                  )}
                  {status.phase2 === 'qualified' && (
                    <Link
                      to={`/trials/${trial.trial_id}/phase3`}
                      className="text-sm text-brand-green hover:underline font-medium"
                    >
                      {status.phase3 === 'not_started' ? 'Start Phase 3' : 'Phase 3'}
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
