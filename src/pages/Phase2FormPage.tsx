import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  getPhase2Submission,
  ensurePhase2Draft,
  savePhase2Draft,
  submitPhase2,
  computePhase2Qualified,
  type Phase2Form,
} from '../lib/phase2'
import { getPhase1Submission } from '../lib/phase1'
import { getTrial } from '../lib/trials'
import { getPhotoCount } from '../lib/assets'
import { PhotoUploader } from '../components/PhotoUploader'
import type { Trial } from '../lib/database.types'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

const EMPTY_FORM: Phase2Form = {
  visit1_date: null,
  visit2_date: null,
  stand_count_delta: null,
  retailer_observation: '',
  emergence_check_complete: false,
}

export function Phase2FormPage() {
  const { trialId } = useParams<{ trialId: string }>()
  const navigate = useNavigate()

  const [trial, setTrial] = useState<Trial | null>(null)
  const [form, setForm] = useState<Phase2Form>(EMPTY_FORM)
  const [photoCount, setPhotoCount] = useState(0)
  const [phase1Qualified, setPhase1Qualified] = useState<boolean | null>(null)
  const [alreadySubmitted, setAlreadySubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitResult, setSubmitResult] = useState<'qualified' | 'not_qualified' | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-save timer ref
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Track whether we have unsaved changes since last save
  const isDirtyRef = useRef(false)

  // ── Load data ──────────────────────────────────────────────
  useEffect(() => {
    if (!trialId) return

    Promise.all([
      getTrial(trialId),
      getPhase1Submission(trialId),
      getPhase2Submission(trialId),
      getPhotoCount(trialId, 'phase2'),
    ])
      .then(async ([t, p1, p2, count]) => {
        setTrial(t)
        setPhotoCount(count)

        const p1Qualified = !!(p1?.submitted_at && p1.qualified_flag)
        setPhase1Qualified(p1Qualified)

        if (p2) {
          setForm({
            visit1_date: p2.visit1_date,
            visit2_date: p2.visit2_date,
            stand_count_delta: p2.stand_count_delta,
            retailer_observation: p2.retailer_observation ?? '',
            emergence_check_complete: p2.emergence_check_complete,
          })
          if (p2.submitted_at) setAlreadySubmitted(true)
        } else if (p1Qualified) {
          // Create empty draft row
          await ensurePhase2Draft(trialId)
        }
      })
      .catch(() => setError('Failed to load form data.'))
      .finally(() => setLoading(false))

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [trialId])

  // ── Auto-save ──────────────────────────────────────────────
  function scheduleAutoSave(updatedForm: Phase2Form) {
    isDirtyRef.current = true
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => doSaveDraft(updatedForm), 30_000)
  }

  async function doSaveDraft(values: Phase2Form) {
    if (!trialId || alreadySubmitted) return
    setSaveStatus('saving')
    try {
      await savePhase2Draft(trialId, values)
      setSaveStatus('saved')
      isDirtyRef.current = false
      setTimeout(() => setSaveStatus('idle'), 3000)
    } catch {
      setSaveStatus('error')
    }
  }

  function updateField<K extends keyof Phase2Form>(key: K, value: Phase2Form[K]) {
    const updated = { ...form, [key]: value }
    setForm(updated)
    scheduleAutoSave(updated)
  }

  async function handleManualSave() {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    await doSaveDraft(form)
  }

  // ── Submit ─────────────────────────────────────────────────
  async function handleSubmit() {
    if (!trialId) return
    setSubmitting(true)
    setError(null)
    try {
      const qualified = await submitPhase2(trialId, form)
      setAlreadySubmitted(true)
      setSubmitResult(qualified ? 'qualified' : 'not_qualified')
    } catch {
      setError('Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Derived state ──────────────────────────────────────────
  const isQualified = computePhase2Qualified(form, photoCount)

  if (loading) {
    return <div className="py-12 text-center text-gray-400 text-sm">Loading…</div>
  }

  // ── Phase 1 not qualified — locked state ───────────────────
  if (phase1Qualified === false) {
    return (
      <div className="max-w-xl mx-auto">
        <Breadcrumb trialName={trial?.field_name} onBack={() => navigate('/dashboard')} />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Phase 2 Observations</h1>
        <p className="text-sm text-gray-500 mb-5">Step 2 of 3</p>

        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-8 text-center">
          <span className="text-4xl mb-3 block">🔒</span>
          <p className="font-semibold text-gray-700">Phase 2 is locked</p>
          <p className="text-sm text-gray-500 mt-1">
            Complete and qualify Phase 1 to unlock Phase 2.
          </p>
          <button
            onClick={() => navigate(`/trials/${trialId}/phase1`)}
            className="mt-4 px-5 py-2.5 bg-brand-green text-white rounded-lg text-sm font-medium hover:bg-brand-green-dark transition-colors"
          >
            Go to Phase 1
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <Breadcrumb trialName={trial?.field_name} onBack={() => navigate('/dashboard')} />
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Phase 2 Observations</h1>
            <p className="text-sm text-gray-500 mt-1">Step 2 of 3 · Field observations & photos</p>
          </div>
          <SaveIndicator status={saveStatus} />
        </div>
      </div>

      {/* Success state */}
      {submitResult === 'qualified' && (
        <div className="mb-5 bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="font-semibold text-green-800">+10 points earned!</p>
          <p className="text-sm text-green-700 mt-0.5">
            Phase 2 qualified. Points added to your leaderboard score.
          </p>
          <button
            onClick={() => navigate('/leaderboard')}
            className="mt-2 text-sm text-green-700 hover:underline font-medium"
          >
            View leaderboard →
          </button>
        </div>
      )}

      {submitResult === 'not_qualified' && (
        <div className="mb-5 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="font-semibold text-yellow-800">Submitted (not qualified)</p>
          <p className="text-sm text-yellow-700 mt-0.5">
            Missing one or more qualification criteria. No points awarded.
          </p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-6">
        {/* Visit dates */}
        <fieldset className="space-y-4" disabled={alreadySubmitted}>
          <legend className="text-sm font-semibold text-gray-700">Field visits</legend>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Visit 1 date *
              </label>
              <input
                type="date"
                value={form.visit1_date ?? ''}
                onChange={(e) => updateField('visit1_date', e.target.value || null)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green disabled:bg-gray-50 disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Visit 2 date *
              </label>
              <input
                type="date"
                value={form.visit2_date ?? ''}
                onChange={(e) => updateField('visit2_date', e.target.value || null)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green disabled:bg-gray-50 disabled:opacity-75"
              />
            </div>
          </div>

          {/* Stand count delta */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Stand count delta
            </label>
            <input
              type="number"
              step="0.1"
              value={form.stand_count_delta ?? ''}
              onChange={(e) =>
                updateField('stand_count_delta', e.target.value === '' ? null : parseFloat(e.target.value))
              }
              placeholder="e.g. 2.5"
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green disabled:bg-gray-50 disabled:opacity-75"
            />
          </div>

          {/* Retailer observation */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Retailer observation
              <span className="ml-1 text-gray-400 font-normal">
                ({form.retailer_observation.length}/1000)
              </span>
            </label>
            <textarea
              maxLength={1000}
              rows={4}
              value={form.retailer_observation}
              onChange={(e) => updateField('retailer_observation', e.target.value)}
              placeholder="Describe what you observed in the field…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green resize-none disabled:bg-gray-50 disabled:opacity-75"
            />
          </div>

          {/* Emergence check */}
          <label
            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              form.emergence_check_complete
                ? 'border-brand-green bg-brand-green/5'
                : 'border-gray-200 hover:bg-gray-50'
            } ${alreadySubmitted ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            <input
              type="checkbox"
              checked={form.emergence_check_complete}
              onChange={(e) => updateField('emergence_check_complete', e.target.checked)}
              disabled={alreadySubmitted}
              className="mt-0.5 w-5 h-5 rounded accent-brand-green shrink-0"
            />
            <span className="text-sm text-gray-700">
              Emergence check complete *
            </span>
          </label>
        </fieldset>

        {/* Divider */}
        <hr className="border-gray-100" />

        {/* Photo upload */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-700">Field photos *</p>
            {photoCount > 0 && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">
                {photoCount} uploaded ✓
              </span>
            )}
          </div>
          <PhotoUploader
            trialId={trialId!}
            phase="phase2"
            disabled={alreadySubmitted}
            onCountChange={setPhotoCount}
            onUploadingChange={setPhotoUploading}
          />
        </div>

        {/* Qualification checklist hint */}
        {!alreadySubmitted && (
          <QualChecklist form={form} photoCount={photoCount} />
        )}

        {error && (
          <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</p>
        )}

        {/* Action buttons */}
        {!alreadySubmitted && (
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={handleManualSave}
              disabled={submitting || saveStatus === 'saving' || photoUploading}
              className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {saveStatus === 'saving' ? 'Saving…' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || saveStatus === 'saving' || photoUploading}
              className="flex-1 py-3 rounded-lg bg-brand-green text-white font-semibold text-sm hover:bg-brand-green-dark transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : isQualified ? 'Submit & Earn 10 pts' : 'Submit'}
            </button>
          </div>
        )}

        {alreadySubmitted && !submitResult && (
          <p className="text-center text-sm text-gray-500">This phase has been submitted.</p>
        )}
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────

function Breadcrumb({ trialName, onBack }: { trialName?: string | null; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-400 mb-1">
      <button onClick={onBack} className="hover:text-gray-600">My Trials</button>
      <span>/</span>
      <span className="text-gray-600">{trialName ?? 'Trial'}</span>
    </div>
  )
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  return (
    <span className={`text-xs font-medium ${
      status === 'saving' ? 'text-gray-400' :
      status === 'saved' ? 'text-green-600' :
      'text-red-500'
    }`}>
      {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved ✓' : 'Save failed'}
    </span>
  )
}

function QualChecklist({ form, photoCount }: { form: Phase2Form; photoCount: number }) {
  const items = [
    { label: 'Visit 1 date recorded', met: !!form.visit1_date },
    { label: 'Visit 2 date recorded', met: !!form.visit2_date },
    { label: 'Emergence check complete', met: form.emergence_check_complete },
    { label: 'At least 1 photo uploaded', met: photoCount >= 1 },
  ]

  const unmet = items.filter((i) => !i.met)
  if (unmet.length === 0) return null

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
      <p className="text-xs font-semibold text-amber-800 mb-1.5">Required to qualify:</p>
      <ul className="space-y-0.5">
        {unmet.map((item) => (
          <li key={item.label} className="text-xs text-amber-700 flex items-center gap-1.5">
            <span>○</span> {item.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
