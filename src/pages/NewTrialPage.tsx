import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getRetailers } from '../lib/retailers'
import { getGrowersByRetailer, createGrower } from '../lib/growers'
import { createTrial } from '../lib/trials'
import { useAuth } from '../context/AuthContext'
import type { Retailer, Grower } from '../lib/database.types'

const TRIAL_TYPES = ['fungicide', 'herbicide', 'insecticide', 'seed treatment', 'other']

export function NewTrialPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [retailers, setRetailers] = useState<Retailer[]>([])
  const [growers, setGrowers] = useState<Grower[]>([])
  const [loadingRetailers, setLoadingRetailers] = useState(true)

  // Form state
  const [retailerId, setRetailerId] = useState('')
  const [growerId, setGrowerId] = useState('')
  const [showNewGrower, setShowNewGrower] = useState(false)
  const [newGrowerName, setNewGrowerName] = useState('')
  const [newFarmName, setNewFarmName] = useState('')
  const [fieldName, setFieldName] = useState('')
  const [fieldLocation, setFieldLocation] = useState('')
  const [latLong, setLatLong] = useState('')
  const [trialType, setTrialType] = useState('')
  const [applicationDate, setApplicationDate] = useState('')
  const [plantingDate, setPlantingDate] = useState('')

  const [geoLoading, setGeoLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getRetailers()
      .then(setRetailers)
      .catch(() => setError('Failed to load retailers.'))
      .finally(() => setLoadingRetailers(false))
  }, [])

  useEffect(() => {
    if (!retailerId) { setGrowers([]); return }
    getGrowersByRetailer(retailerId)
      .then(setGrowers)
      .catch(() => setError('Failed to load growers.'))
  }, [retailerId])

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatLong(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`)
        setGeoLoading(false)
      },
      () => {
        setError('Could not get your location. Please enter it manually.')
        setGeoLoading(false)
      },
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)
    setSubmitting(true)

    try {
      let finalGrowerId = growerId

      // Create new grower inline if needed
      if (showNewGrower) {
        if (!newGrowerName.trim()) {
          setError('Grower name is required.')
          setSubmitting(false)
          return
        }
        const newGrower = await createGrower({
          grower_name: newGrowerName.trim(),
          farm_name: newFarmName.trim() || null,
          contact_phone: null,
          contact_email: null,
          retailer_id: retailerId,
          created_by: user?.user_id ?? null,
        })
        finalGrowerId = newGrower.grower_id
      }

      const trial = await createTrial(
        {
          retailer_id: retailerId,
          grower_id: finalGrowerId,
          field_name: fieldName,
          field_location: fieldLocation,
          lat_long: latLong || undefined,
          trial_type: trialType,
          application_date: applicationDate || undefined,
          planting_date: plantingDate || undefined,
        },
        user.user_id,
      )

      navigate(`/trials/${trial.trial_id}/phase1`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create trial.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">New Trial</h1>
        <p className="text-sm text-gray-500 mt-1">Fill in the trial details. Required fields are marked *</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
        {/* Retailer */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Retailer *
          </label>
          {loadingRetailers ? (
            <p className="text-sm text-gray-400">Loading retailers…</p>
          ) : (
            <select
              required
              value={retailerId}
              onChange={(e) => { setRetailerId(e.target.value); setGrowerId('') }}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green bg-white"
            >
              <option value="">Select a retailer</option>
              {retailers.map((r) => (
                <option key={r.retailer_id} value={r.retailer_id}>
                  {r.retailer_name}{r.location_name ? ` — ${r.location_name}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Grower */}
        {retailerId && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Grower *
            </label>
            {!showNewGrower ? (
              <div className="space-y-2">
                <select
                  value={growerId}
                  onChange={(e) => setGrowerId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green bg-white"
                >
                  <option value="">Select a grower</option>
                  {growers.map((g) => (
                    <option key={g.grower_id} value={g.grower_id}>
                      {g.grower_name}{g.farm_name ? ` (${g.farm_name})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => { setShowNewGrower(true); setGrowerId('') }}
                  className="text-sm text-brand-green hover:underline"
                >
                  + Add new grower
                </button>
              </div>
            ) : (
              <div className="space-y-3 bg-gray-50 border border-gray-200 rounded-lg p-4">
                <p className="text-sm font-medium text-gray-700">New grower</p>
                <input
                  type="text"
                  placeholder="Grower name *"
                  value={newGrowerName}
                  onChange={(e) => setNewGrowerName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
                />
                <input
                  type="text"
                  placeholder="Farm name (optional)"
                  value={newFarmName}
                  onChange={(e) => setNewFarmName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
                />
                <button
                  type="button"
                  onClick={() => { setShowNewGrower(false); setNewGrowerName(''); setNewFarmName('') }}
                  className="text-sm text-gray-500 hover:underline"
                >
                  Cancel — select existing grower
                </button>
              </div>
            )}
          </div>
        )}

        {/* Field Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Field name *
          </label>
          <input
            type="text"
            required
            value={fieldName}
            onChange={(e) => setFieldName(e.target.value)}
            placeholder="e.g. North 40"
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
          />
        </div>

        {/* Field Location */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Field location *
          </label>
          <input
            type="text"
            required
            value={fieldLocation}
            onChange={(e) => setFieldLocation(e.target.value)}
            placeholder="e.g. County Rd 4, Township 12N"
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
          />
        </div>

        {/* Lat/Long */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            GPS coordinates (optional)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={latLong}
              onChange={(e) => setLatLong(e.target.value)}
              placeholder="lat, lng"
              className="flex-1 border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
            />
            <button
              type="button"
              onClick={handleUseLocation}
              disabled={geoLoading}
              className="px-4 py-3 border border-brand-green text-brand-green rounded-lg text-sm font-medium hover:bg-brand-green/5 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {geoLoading ? '…' : 'Use my location'}
            </button>
          </div>
        </div>

        {/* Trial Type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Trial type
          </label>
          <select
            value={trialType}
            onChange={(e) => setTrialType(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green bg-white"
          >
            <option value="">Select type</option>
            {TRIAL_TYPES.map((t) => (
              <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Application date
            </label>
            <input
              type="date"
              value={applicationDate}
              onChange={(e) => setApplicationDate(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Planting date
            </label>
            <input
              type="date"
              value={plantingDate}
              onChange={(e) => setPlantingDate(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand-green"
            />
          </div>
        </div>

        {error && (
          <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-3">{error}</p>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium text-sm hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !retailerId || (!growerId && !showNewGrower) || !fieldName || !fieldLocation}
            className="flex-1 py-3 rounded-lg bg-brand-green text-white font-semibold text-sm hover:bg-brand-green-dark transition-colors disabled:opacity-50"
          >
            {submitting ? 'Creating…' : 'Create Trial'}
          </button>
        </div>
      </form>
    </div>
  )
}
