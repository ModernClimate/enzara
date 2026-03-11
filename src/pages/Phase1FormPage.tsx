import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  getPhase1Submission,
  savePhase1Draft,
  submitPhase1,
  computePhase1Qualified,
  type Phase1Form,
} from '../lib/phase1'
import { getTrial } from '../lib/trials'
import type { Trial } from '../lib/database.types'

const CHECKBOXES: { key: keyof Phase1Form; label: string }[] = [
  { key: 'retailer_awareness_confirmed', label: 'Retailer is aware of the trial' },
  { key: 'retail_location_confirmed', label: 'Retail location confirmed' },
  { key: 'crop_specialist_confirmed', label: 'Crop specialist confirmed' },
  { key: 'field_location_confirmed', label: 'Field location confirmed' },
  { key: 'application_rate_confirmed', label: 'Application rate confirmed' },
]

const EMPTY_FORM: Phase1Form = {
  retailer_awareness_confirmed: false,
  retail_location_confirmed: false,
  crop_specialist_confirmed: false,
  field_location_confirmed: false,
  application_rate_confirmed: false,
  grower_count: 0,
}

export function Phase1FormPage() {
  const { trialId } = useParams<{ trialId: string }>()
  const navigate = useNavigate()

  const [trial, setTrial] = useState<Trial | null>(null)
  const [form, setForm] = useState<Phase1Form>(EMPTY_FORM)
  const [alreadySubmitted, setAlreadySubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [submitResult, setSubmitResult] = useState<'qualified' | 'not_qualified' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!trialId) return
    Promise.all([getTrial(trialId), getPhase1Submission(trialId)])
      .then(([t, sub]) => {
        setTrial(t)
        if (sub) {
          setForm({
            retailer_awareness_confirmed: sub.retailer_awareness_confirmed,
            retail_location_confirmed: sub.retail_location_confirmed,
            crop_specialist_confirmed: sub.crop_specialist_confirmed,
            field_location_confirmed: sub.field_location_confirmed,
            application_rate_confirmed: sub.application_rate_confirmed,
            grower_count: sub.grower_count,
          })
          if (sub.submitted_at) setAlreadySubmitted(true)
        }
      })
      .catch(() => setError('Failed to load form data.'))
      .finally(() => setLoading(false))
  }, [trialId])

  function toggleCheckbox(key: keyof Phase1Form) {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }))
    setSaveMessage(null)
    setSubmitResult(null)
  }

  async function handleSaveDraft() {
    if (!trialId) return
    setSaving(true)
    setError(null)
    try {
      await savePhase1Draft(trialId, form)
      setSaveMessage('Draft saved.')
      setTimeout(() => setSaveMessage(null), 3000)
    } catch (e) {
      setError('Could not save draft.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit() {
    if (!trialId) return
    setSubmitting(true)
    setError(null)
    try {
      const qualified = await submitPhase1(trialId, form)
      setAlreadySubmitted(true)
      setSubmitResult(qualified ? 'qualified' : 'not_qualified')
    } catch (e) {
      setError('Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const isQualified = computePhase1Qualified(form)
  const checkedCount = CHECKBOXES.filter((c) => form[c.key]).length

  if (loading) {
    return <div className="py-12 text-center text-gray-400 text-sm">Loading…</div>
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 text-sm text-gray-400 mb-1">
          <button onClick={() => navigate('/dashboard')} className="hover:text-gray-600">
            My Trials
          </button>
          <span>/</span>
          <span className="text-gray-600">{trial?.field_name ?? 'Trial'}</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Phase 1 Submission</h1>
        <p className="text-sm text-gray-500 mt-1">Step 1 of 3 · Complete all items to qualify</p>
      </div>

      {/* Progress bar */}
      <div className="mb-5">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>{checkedCount} of 5 confirmations</span>
          <span>{isQualified ? 'Ready to submit' : 'Incomplete'}</span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-green rounded-full transition-all"
            style={{ width: `${(checkedCount / 5) * 100}%` }}
          />
        </div>
      </div>

      {/* Success state */}
      {submitResult === 'qualified' && (
        <div className="mb-5 bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="font-semibold text-green-800">+10 points earned!</p>
          <p className="text-sm text-green-700 mt-0.5">
            Phase 1 qualified. Points have been added to your leaderboard score.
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
            Not all qualification criteria were met. No points awarded at this time.
          </p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
        {/* Checkboxes */}
        <div className="space-y-3">
          {CHECKBOXES.map(({ key, label }) => (
            <label
              key={key}
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                form[key]
                  ? 'border-brand-green bg-brand-green/5'
                  : 'border-gray-200 hover:bg-gray-50'
              } ${alreadySubmitted ? 'opacity-75 cursor-not-allowed' : ''}`}
            >
              <input
                type="checkbox"
                checked={!!form[key]}
                onChange={() => !alreadySubmitted && toggleCheckbox(key)}
                disabled={alreadySubmitted}
                className="mt-0.5 w-5 h-5 rounded accent-brand-green shrink-0"
              />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>

        {/* Grower count */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Grower count *
          </label>
          <input
            type="number"
            min={0}
            value={form.grower_count}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, grower_count: parseInt(e.target.value) || 0 }))
              setSaveMessage(null)
            }}
            disabled={alreadySubmitted}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green disabled:opacity-75 disabled:cursor-not-allowed"
          />
          {form.grower_count < 1 && (
            <p className="text-xs text-amber-600 mt-1">At least 1 grower required to qualify</p>
          )}
        </div>

        {error && (
          <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</p>
        )}

        {saveMessage && (
          <p className="text-green-700 text-sm">{saveMessage}</p>
        )}

        {/* Actions */}
        {!alreadySubmitted && (
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || submitting}
              className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || saving}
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
