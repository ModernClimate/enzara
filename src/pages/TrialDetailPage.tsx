import { useEffect, useState, type FormEvent } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getTrialWithDetails, updateTrial } from '../lib/trials'

type TrialDetail = Awaited<ReturnType<typeof getTrialWithDetails>>

const TRIAL_TYPES = ['fungicide', 'herbicide', 'insecticide', 'seed treatment', 'other']

function phaseState(trial: TrialDetail) {
  const p1 = (trial as any).phase1_submissions
  const p2 = (trial as any).phase2_submissions
  const p3 = (trial as any).phase3_workshops
  return {
    phase1: {
      submitted: !!p1?.submitted_at,
      qualified: !!p1?.qualified_flag,
    },
    phase2: {
      submitted: !!p2?.submitted_at,
      qualified: !!p2?.qualified_flag,
      unlocked: !!p1?.submitted_at, // unlocks once Phase 1 is submitted
    },
    phase3: {
      submitted: !!p3,
      qualified: !!p3?.qualified_flag,
      unlocked: !!p2?.submitted_at, // unlocks once Phase 2 is submitted
    },
  }
}

function PhaseBadge({ submitted, qualified }: { submitted: boolean; qualified: boolean }) {
  if (qualified) return <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">Qualified</span>
  if (submitted) return <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">Submitted</span>
  return <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">Not started</span>
}

export function TrialDetailPage() {
  const { trialId } = useParams<{ trialId: string }>()
  const navigate = useNavigate()

  const [trial, setTrial] = useState<TrialDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Edit mode
  const [editing, setEditing] = useState(false)
  const [fieldName, setFieldName] = useState('')
  const [fieldLocation, setFieldLocation] = useState('')
  const [latLong, setLatLong] = useState('')
  const [trialType, setTrialType] = useState('')
  const [applicationDate, setApplicationDate] = useState('')
  const [plantingDate, setPlantingDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)

  useEffect(() => {
    if (!trialId) return
    getTrialWithDetails(trialId)
      .then(setTrial)
      .catch(() => setError('Failed to load trial.'))
      .finally(() => setLoading(false))
  }, [trialId])

  function startEdit() {
    if (!trial) return
    setFieldName(trial.field_name ?? '')
    setFieldLocation(trial.field_location ?? '')
    setLatLong(trial.lat_long ?? '')
    setTrialType(trial.trial_type ?? '')
    setApplicationDate(trial.application_date ?? '')
    setPlantingDate(trial.planting_date ?? '')
    setEditing(true)
  }

  function handleUseLocation() {
    if (!navigator.geolocation) return
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatLong(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`)
        setGeoLoading(false)
      },
      () => { setGeoLoading(false) },
    )
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!trialId) return
    setSaving(true)
    setError(null)
    try {
      const updated = await updateTrial(trialId, {
        field_name: fieldName,
        field_location: fieldLocation,
        lat_long: latLong || undefined,
        trial_type: trialType || undefined,
        application_date: applicationDate || undefined,
        planting_date: plantingDate || undefined,
      })
      setTrial((prev) => prev ? { ...prev, ...updated } : prev)
      setEditing(false)
    } catch {
      setError('Failed to save changes.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-gray-500 text-sm">Loading…</p>
  if (error && !trial) return <p className="text-red-600 text-sm">{error}</p>
  if (!trial) return null

  const phases = phaseState(trial)
  const retailer = (trial as any).retailers
  const grower = (trial as any).growers

  return (
    <div className="max-w-xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-gray-400 hover:text-gray-600 transition-colors text-sm"
        >
          ← Back
        </button>
        <h1 className="text-xl font-bold text-gray-900 flex-1 truncate">
          {trial.field_name ?? 'Unnamed Trial'}
        </h1>
        <span className={`text-xs px-2 py-1 rounded-full font-medium shrink-0 ${
          trial.status === 'active' ? 'bg-green-50 text-green-700' :
          trial.status === 'completed' ? 'bg-blue-50 text-blue-700' :
          'bg-gray-100 text-gray-500'
        }`}>
          {trial.status}
        </span>
      </div>

      {/* Trial info card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        {editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <p className="text-sm font-semibold text-gray-700">Edit trial info</p>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Field name *</label>
              <input
                required
                type="text"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Field location *</label>
              <input
                required
                type="text"
                value={fieldLocation}
                onChange={(e) => setFieldLocation(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">GPS coordinates</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={latLong}
                  onChange={(e) => setLatLong(e.target.value)}
                  placeholder="lat, lng"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
                />
                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={geoLoading}
                  className="px-3 py-2 border border-brand-green text-brand-green rounded-lg text-xs font-medium hover:bg-brand-green/5 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {geoLoading ? '…' : 'Use location'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Trial type</label>
              <select
                value={trialType}
                onChange={(e) => setTrialType(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40 bg-white"
              >
                <option value="">Select type</option>
                {TRIAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Application date</label>
                <input
                  type="date"
                  value={applicationDate}
                  onChange={(e) => setApplicationDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Planting date</label>
                <input
                  type="date"
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
                />
              </div>
            </div>

            {error && <p className="text-red-600 text-sm">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2 rounded-lg bg-brand-green text-white text-sm font-medium hover:bg-brand-green-dark transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between">
              <p className="text-sm font-semibold text-gray-700">Trial info</p>
              <button
                onClick={startEdit}
                className="text-xs text-brand-green hover:underline font-medium"
              >
                Edit
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-gray-400">Retailer</dt>
                <dd className="text-gray-800">
                  {retailer?.retailer_name ?? '—'}
                  {retailer?.location_name && <span className="text-gray-500"> — {retailer.location_name}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Grower</dt>
                <dd className="text-gray-800">
                  {grower?.grower_name ?? '—'}
                  {grower?.farm_name && <span className="text-gray-500"> ({grower.farm_name})</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Field name</dt>
                <dd className="text-gray-800">{trial.field_name ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Trial type</dt>
                <dd className="text-gray-800 capitalize">{trial.trial_type ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Field location</dt>
                <dd className="text-gray-800">{trial.field_location ?? '—'}</dd>
              </div>
              {trial.lat_long && (
                <div>
                  <dt className="text-xs text-gray-400">GPS</dt>
                  <dd className="text-gray-800 font-mono text-xs">{trial.lat_long}</dd>
                </div>
              )}
              {trial.application_date && (
                <div>
                  <dt className="text-xs text-gray-400">Application date</dt>
                  <dd className="text-gray-800">{trial.application_date}</dd>
                </div>
              )}
              {trial.planting_date && (
                <div>
                  <dt className="text-xs text-gray-400">Planting date</dt>
                  <dd className="text-gray-800">{trial.planting_date}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </div>

      {/* Phase cards */}
      <div className="space-y-3">
        {/* Phase 1 — always accessible */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="font-medium text-sm text-gray-900">Phase 1 — Setup &amp; Confirmation</p>
            <div className="mt-1">
              <PhaseBadge submitted={phases.phase1.submitted} qualified={phases.phase1.qualified} />
            </div>
          </div>
          <Link
            to={`/trials/${trialId}/phase1`}
            className="text-sm text-brand-green hover:underline font-medium shrink-0"
          >
            {phases.phase1.submitted ? 'View / Edit' : 'Start'}
          </Link>
        </div>

        {/* Phase 2 — unlocks after Phase 1 submitted */}
        <div className={`bg-white rounded-xl border p-4 flex items-center justify-between ${
          phases.phase2.unlocked ? 'border-gray-200' : 'border-gray-100 opacity-50'
        }`}>
          <div>
            <p className="font-medium text-sm text-gray-900">Phase 2 — Field Data</p>
            <div className="mt-1">
              {phases.phase2.unlocked
                ? <PhaseBadge submitted={phases.phase2.submitted} qualified={phases.phase2.qualified} />
                : <span className="text-xs text-gray-400">Complete Phase 1 first</span>
              }
            </div>
          </div>
          {phases.phase2.unlocked && (
            <Link
              to={`/trials/${trialId}/phase2`}
              className="text-sm text-brand-green hover:underline font-medium shrink-0"
            >
              {phases.phase2.submitted ? 'View / Edit' : 'Start'}
            </Link>
          )}
        </div>

        {/* Phase 3 — unlocks after Phase 2 submitted */}
        <div className={`bg-white rounded-xl border p-4 flex items-center justify-between ${
          phases.phase3.unlocked ? 'border-gray-200' : 'border-gray-100 opacity-50'
        }`}>
          <div>
            <p className="font-medium text-sm text-gray-900">Phase 3 — Workshop</p>
            <div className="mt-1">
              {phases.phase3.unlocked
                ? <PhaseBadge submitted={phases.phase3.submitted} qualified={phases.phase3.qualified} />
                : <span className="text-xs text-gray-400">Complete Phase 2 first</span>
              }
            </div>
          </div>
          {phases.phase3.unlocked && (
            <Link
              to={`/trials/${trialId}/phase3`}
              className="text-sm text-brand-green hover:underline font-medium shrink-0"
            >
              {phases.phase3.submitted ? 'View / Edit' : 'Start'}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
