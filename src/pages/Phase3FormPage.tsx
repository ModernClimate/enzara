import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  getPhase3Workshop,
  savePhase3Draft,
  submitPhase3,
  computePhase3Qualified,
  type Phase3Form,
} from '../lib/phase3'
import { getPhase2Submission } from '../lib/phase2'
import { getTrial } from '../lib/trials'
import type { Trial } from '../lib/database.types'

const EMPTY_FORM: Phase3Form = {
  workshop_date: null,
  rsm_present: false,
  fsa_present: false,
  retail_specialist_present: false,
  grower_present: false,
  results_review_complete: false,
}

const CHECKBOXES: Array<{ key: keyof Phase3Form; label: string; required: boolean }> = [
  { key: 'rsm_present', label: 'RSM present', required: true },
  { key: 'fsa_present', label: 'FSA present', required: false },
  { key: 'retail_specialist_present', label: 'Retail specialist present', required: false },
  { key: 'grower_present', label: 'Grower present', required: true },
  { key: 'results_review_complete', label: 'Results review complete', required: true },
]

export function Phase3FormPage() {
  const { trialId } = useParams<{ trialId: string }>()
  const navigate = useNavigate()

  const [trial, setTrial] = useState<Trial | null>(null)
  const [form, setForm] = useState<Phase3Form>(EMPTY_FORM)
  const [phase2Qualified, setPhase2Qualified] = useState<boolean | null>(null)
  const [alreadySubmitted, setAlreadySubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [submitResult, setSubmitResult] = useState<'qualified' | 'not_qualified' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!trialId) return

    Promise.all([
      getTrial(trialId),
      getPhase2Submission(trialId),
      getPhase3Workshop(trialId),
    ])
      .then(([t, p2, p3]) => {
        setTrial(t)
        setPhase2Qualified(!!(p2?.submitted_at && p2.qualified_flag))
        if (p3) {
          setAlreadySubmitted(!!(p3 as any).submitted_at)
          setForm({
            workshop_date: p3.workshop_date ?? null,
            rsm_present: p3.rsm_present,
            fsa_present: p3.fsa_present,
            retail_specialist_present: p3.retail_specialist_present,
            grower_present: p3.grower_present,
            results_review_complete: p3.results_review_complete,
          })
        }
      })
      .catch(() => setError('Failed to load Phase 3 data.'))
      .finally(() => setLoading(false))
  }, [trialId])

  async function handleSaveDraft() {
    if (!trialId) return
    setSaving(true)
    setSaveMessage(null)
    try {
      await savePhase3Draft(trialId, form)
      setSaveMessage('Draft saved')
      setTimeout(() => setSaveMessage(null), 3000)
    } catch {
      setSaveMessage('Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit() {
    if (!trialId) return
    setSubmitting(true)
    setError(null)
    try {
      const qualified = await submitPhase3(trialId, form)
      setAlreadySubmitted(true)
      setSubmitResult(qualified ? 'qualified' : 'not_qualified')
    } catch {
      setError('Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const isQualified = computePhase3Qualified(form)

  if (loading) return <div className="p-4 text-sm text-gray-500">Loading…</div>
  if (error && !trial) return <div className="p-4 text-sm text-red-600">{error}</div>

  return (
    <div className="max-w-lg mx-auto space-y-5">
      {/* Header */}
      <div>
        <button
          onClick={() => navigate('/dashboard')}
          className="text-sm text-gray-400 hover:text-gray-600 mb-2 flex items-center gap-1"
        >
          ← Back
        </button>
        <h1 className="text-xl font-bold text-gray-900">Phase 3 — Workshop</h1>
        <p className="text-sm text-gray-500 mt-0.5">{trial?.field_name ?? 'Trial'}</p>
      </div>

      {/* Locked state */}
      {phase2Qualified === false && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 text-center">
          <p className="text-2xl mb-2">🔒</p>
          <p className="font-semibold text-gray-700">Phase 3 is locked</p>
          <p className="text-sm text-gray-500 mt-1">
            Complete and qualify Phase 2 to unlock Phase 3.
          </p>
        </div>
      )}

      {/* Success banner */}
      {submitResult === 'qualified' && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
          <p className="text-2xl mb-1">🎉</p>
          <p className="font-semibold text-green-800">Workshop complete — +50 points earned!</p>
          <p className="text-sm text-green-600 mt-1">Trial marked as completed.</p>
        </div>
      )}

      {submitResult === 'not_qualified' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="font-semibold text-yellow-800">Submitted — not yet qualified</p>
          <p className="text-sm text-yellow-600 mt-1">
            RSM present, grower present, and results review must all be confirmed to qualify.
          </p>
        </div>
      )}

      {phase2Qualified && (
        <fieldset disabled={alreadySubmitted} className="space-y-5">
          {/* Workshop date */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Workshop date <span className="text-red-400">*</span>
            </label>
            <input
              type="date"
              value={form.workshop_date ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, workshop_date: e.target.value || null }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40 disabled:bg-gray-50 disabled:text-gray-400"
            />
            {!form.workshop_date && !alreadySubmitted && (
              <p className="text-xs text-gray-400 mt-1">Required to qualify</p>
            )}
          </div>

          {/* Attendance checkboxes */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            <p className="text-sm font-semibold text-gray-700">Attendance &amp; completion</p>
            {CHECKBOXES.map(({ key, label, required }) => (
              <label
                key={key}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  form[key as keyof Phase3Form]
                    ? 'border-brand-green bg-brand-green/5'
                    : 'border-gray-200 bg-gray-50'
                } ${alreadySubmitted ? 'cursor-default' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={form[key as keyof Phase3Form] as boolean}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                  className="w-4 h-4 accent-brand-green"
                />
                <span className="text-sm text-gray-800 flex-1">{label}</span>
                {required && <span className="text-xs text-gray-400">required</span>}
              </label>
            ))}
          </div>

          {/* Qualification checklist */}
          {!alreadySubmitted && <QualChecklist form={form} />}

          {error && (
            <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</p>
          )}

          {/* Action buttons */}
          {!alreadySubmitted && (
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={saving || submitting}
                className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : saveMessage ?? 'Save Draft'}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || submitting}
                className="flex-1 py-3 rounded-lg bg-brand-green text-white font-semibold text-sm hover:bg-brand-green-dark transition-colors disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : isQualified ? 'Submit & Earn 50 pts' : 'Submit'}
              </button>
            </div>
          )}

          {alreadySubmitted && !submitResult && (
            <p className="text-center text-sm text-gray-500">This phase has been submitted.</p>
          )}
        </fieldset>
      )}
    </div>
  )
}

function QualChecklist({ form }: { form: Phase3Form }) {
  const checks = [
    { label: 'Workshop date set', done: !!form.workshop_date },
    { label: 'RSM present', done: form.rsm_present },
    { label: 'Grower present', done: form.grower_present },
    { label: 'Results review complete', done: form.results_review_complete },
  ]

  if (checks.every((c) => c.done)) return null

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
      <p className="text-xs font-semibold text-amber-700 mb-2 uppercase tracking-wide">
        Required to qualify
      </p>
      <ul className="space-y-1">
        {checks.map(({ label, done }) => (
          <li key={label} className="flex items-center gap-2 text-sm">
            <span className={done ? 'text-green-500' : 'text-gray-300'}>{done ? '✓' : '○'}</span>
            <span className={done ? 'text-gray-400 line-through' : 'text-amber-800'}>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
