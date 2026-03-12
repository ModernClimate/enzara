import { useEffect, useState, type FormEvent } from 'react'
import { getAssets, getSignedUrl } from '../lib/assets'
import type { Asset } from '../lib/assets'
import { getTrialsWithDetails } from '../lib/trials'
import { getRetailers, createRetailer, updateRetailer, deleteRetailer, setRetailerActive } from '../lib/retailers'
import { getGrowersByRetailerWithCreator } from '../lib/growers'
import { LeaderboardTable } from '../components/LeaderboardTable'
import { supabase } from '../lib/supabase'
import type { Retailer } from '../lib/database.types'

type TrialRow = Awaited<ReturnType<typeof getTrialsWithDetails>>[number]
type Tab = 'trials' | 'rsms' | 'leaderboard' | 'retailers'

export function AdminDashboard() {
  const [trials, setTrials] = useState<TrialRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('trials')
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-report`,
        {
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        },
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
        {([
          { id: 'trials', label: 'Trials' },
          { id: 'rsms', label: 'RSMs' },
          { id: 'leaderboard', label: 'Leaderboard' },
          { id: 'retailers', label: 'Retailers' },
        ] as const).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === id
                ? 'border-brand-green text-brand-green'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'rsms' && <RsmTab trials={trials} trialsLoading={loading} />}
      {tab === 'leaderboard' && <LeaderboardTable />}
      {tab === 'retailers' && <RetailersTab />}

      {tab === 'trials' && (
        <>
          {loading && <p className="text-gray-500 text-sm">Loading…</p>}
          {error && <p className="text-red-600 text-sm">{error}</p>}

          {!loading && trials.length === 0 && (
            <p className="text-gray-400 text-sm">No trials found.</p>
          )}

          {!loading && trials.length > 0 && (
            <TrialsTable trials={trials} />
          )}
        </>
      )}
    </div>
  )
}

interface RetailerFormState {
  name: string
  locationName: string
  address: string
  state: string
  cropSpecialist: string
}

const EMPTY_RETAILER_FORM: RetailerFormState = {
  name: '',
  locationName: '',
  address: '',
  state: '',
  cropSpecialist: '',
}

function RetailerFormFields({
  values,
  onChange,
}: {
  values: RetailerFormState
  onChange: (v: RetailerFormState) => void
}) {
  return (
    <>
      <input
        required
        type="text"
        placeholder="Retailer name *"
        value={values.name}
        onChange={(e) => onChange({ ...values, name: e.target.value })}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
      />
      <input
        type="text"
        placeholder="Location name (e.g. Ames North)"
        value={values.locationName}
        onChange={(e) => onChange({ ...values, locationName: e.target.value })}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
      />
      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          placeholder="Address"
          value={values.address}
          onChange={(e) => onChange({ ...values, address: e.target.value })}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
        />
        <input
          type="text"
          placeholder="State"
          value={values.state}
          onChange={(e) => onChange({ ...values, state: e.target.value })}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
        />
      </div>
      <input
        type="text"
        placeholder="Crop specialist name"
        value={values.cropSpecialist}
        onChange={(e) => onChange({ ...values, cropSpecialist: e.target.value })}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/40"
      />
    </>
  )
}

function RetailersTab() {
  const [retailers, setRetailers] = useState<Retailer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Add form
  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState<RetailerFormState>(EMPTY_RETAILER_FORM)
  const [adding, setAdding] = useState(false)

  // Edit state: which retailer_id is being edited
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<RetailerFormState>(EMPTY_RETAILER_FORM)
  const [editSaving, setEditSaving] = useState(false)

  useEffect(() => {
    getRetailers(false) // admin sees all, including disabled
      .then(setRetailers)
      .catch(() => setError('Failed to load retailers.'))
      .finally(() => setLoading(false))
  }, [])

  function patch(id: string, changes: Partial<Retailer>) {
    setRetailers((prev) => prev.map((r) => (r.retailer_id === id ? { ...r, ...changes } : r)))
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    setAdding(true)
    setError(null)
    try {
      const created = await createRetailer({
        retailer_name: addForm.name.trim(),
        location_name: addForm.locationName.trim() || null,
        address: addForm.address.trim() || null,
        state: addForm.state.trim() || null,
        crop_specialist: addForm.cropSpecialist.trim() || null,
        assigned_rsm_id: null,
      })
      setRetailers((prev) =>
        [...prev, created].sort((a, b) => a.retailer_name.localeCompare(b.retailer_name)),
      )
      setAddForm(EMPTY_RETAILER_FORM)
      setShowAddForm(false)
    } catch {
      setError('Failed to add retailer.')
    } finally {
      setAdding(false)
    }
  }

  function startEdit(r: Retailer) {
    setEditingId(r.retailer_id)
    setEditForm({
      name: r.retailer_name,
      locationName: r.location_name ?? '',
      address: r.address ?? '',
      state: r.state ?? '',
      cropSpecialist: r.crop_specialist ?? '',
    })
  }

  async function handleSaveEdit(e: FormEvent, retailerId: string) {
    e.preventDefault()
    setEditSaving(true)
    try {
      const updated = await updateRetailer(retailerId, {
        retailer_name: editForm.name.trim(),
        location_name: editForm.locationName.trim() || null,
        address: editForm.address.trim() || null,
        state: editForm.state.trim() || null,
        crop_specialist: editForm.cropSpecialist.trim() || null,
      })
      patch(retailerId, updated)
      setEditingId(null)
    } catch {
      setError('Failed to save changes.')
    } finally {
      setEditSaving(false)
    }
  }

  async function handleToggleActive(r: Retailer) {
    const next = !r.is_active
    patch(r.retailer_id, { is_active: next })
    try {
      await setRetailerActive(r.retailer_id, next)
    } catch {
      patch(r.retailer_id, { is_active: r.is_active }) // revert
      setError('Failed to update status.')
    }
  }

  async function handleDelete(retailerId: string) {
    if (!confirm('Delete this retailer? This cannot be undone.')) return
    setRetailers((prev) => prev.filter((r) => r.retailer_id !== retailerId))
    try {
      await deleteRetailer(retailerId)
    } catch {
      setError('Failed to delete retailer.')
      // Reload to restore state
      getRetailers(false).then(setRetailers).catch(() => {})
    }
  }

  const activeCount = retailers.filter((r) => r.is_active).length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {activeCount} active · {retailers.length - activeCount} disabled
        </p>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="bg-brand-green text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-green-dark transition-colors"
          >
            + Add Retailer
          </button>
        )}
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      {/* Add form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <p className="text-sm font-semibold text-gray-700">New retailer</p>
          <RetailerFormFields values={addForm} onChange={setAddForm} />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => { setShowAddForm(false); setAddForm(EMPTY_RETAILER_FORM) }}
              className="flex-1 py-2 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adding || !addForm.name.trim()}
              className="flex-1 py-2 rounded-lg bg-brand-green text-white text-sm font-medium hover:bg-brand-green-dark transition-colors disabled:opacity-50"
            >
              {adding ? 'Saving…' : 'Add Retailer'}
            </button>
          </div>
        </form>
      )}

      {loading && <p className="text-gray-500 text-sm">Loading…</p>}
      {!loading && retailers.length === 0 && (
        <p className="text-gray-400 text-sm">No retailers yet. Add one above.</p>
      )}

      {!loading && retailers.length > 0 && (
        <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
          {retailers.map((r) => (
            <div key={r.retailer_id} className={`bg-white px-4 py-3 ${!r.is_active ? 'opacity-50' : ''}`}>
              {editingId === r.retailer_id ? (
                /* ── Inline edit form ── */
                <form onSubmit={(e) => handleSaveEdit(e, r.retailer_id)} className="space-y-3">
                  <RetailerFormFields values={editForm} onChange={setEditForm} />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex-1 py-1.5 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving || !editForm.name.trim()}
                      className="flex-1 py-1.5 rounded-lg bg-brand-green text-white text-sm font-medium hover:bg-brand-green-dark transition-colors disabled:opacity-50"
                    >
                      {editSaving ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </form>
              ) : (
                /* ── Row view ── */
                <RetailerRow
                  r={r}
                  onEdit={() => startEdit(r)}
                  onToggleActive={() => handleToggleActive(r)}
                  onDelete={() => handleDelete(r.retailer_id)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function RetailerGrowersSection({ retailerId }: { retailerId: string }) {
  type GrowerWithCreator = Awaited<ReturnType<typeof getGrowersByRetailerWithCreator>>[number]
  const [growers, setGrowers] = useState<GrowerWithCreator[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getGrowersByRetailerWithCreator(retailerId)
      .then(setGrowers)
      .finally(() => setLoading(false))
  }, [retailerId])

  if (loading) return (
    <div className="ml-4 mt-2 pl-4 border-l-2 border-gray-100">
      <p className="text-xs text-gray-400">Loading growers…</p>
    </div>
  )
  if (growers.length === 0) return (
    <div className="ml-4 mt-2 pl-4 border-l-2 border-gray-100">
      <p className="text-xs text-gray-400">No growers linked to this retailer.</p>
    </div>
  )

  return (
    <div className="ml-4 mt-2 pl-4 border-l-2 border-gray-200 space-y-2">
      {growers.map((g) => (
        <div key={g.grower_id} className="flex items-start justify-between gap-4 py-1">
          <div className="min-w-0">
            <span className="text-xs font-medium text-gray-800">{g.grower_name}</span>
            {g.farm_name && (
              <span className="text-xs text-gray-400"> · {g.farm_name}</span>
            )}
          </div>
          <span className="text-xs text-gray-400 shrink-0">
            {g.creator_name ? `Added by ${g.creator_name}` : 'Added by unknown'}
          </span>
        </div>
      ))}
    </div>
  )
}

function RetailerRow({
  r,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  r: Retailer
  onEdit: () => void
  onToggleActive: () => void
  onDelete: () => void
}) {
  const [showGrowers, setShowGrowers] = useState(false)

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-gray-900 text-sm">
            {r.retailer_name}
            {r.location_name && (
              <span className="font-normal text-gray-500"> — {r.location_name}</span>
            )}
            {!r.is_active && (
              <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                disabled
              </span>
            )}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            {[r.address, r.state].filter(Boolean).join(', ') || 'No address'}
            {r.crop_specialist && ` · ${r.crop_specialist}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowGrowers((v) => !v)}
            className="text-xs text-gray-500 hover:text-gray-800 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
          >
            {showGrowers ? 'Hide growers' : 'Growers'}
          </button>
          <button
            onClick={onEdit}
            className="text-xs text-gray-500 hover:text-gray-800 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
          >
            Edit
          </button>
          <button
            onClick={onToggleActive}
            className={`text-xs px-2 py-1 rounded transition-colors ${
              r.is_active
                ? 'text-yellow-700 hover:bg-yellow-50'
                : 'text-green-700 hover:bg-green-50'
            }`}
          >
            {r.is_active ? 'Disable' : 'Enable'}
          </button>
          <button
            onClick={onDelete}
            className="text-xs text-red-500 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>

      {showGrowers && <RetailerGrowersSection retailerId={r.retailer_id} />}
    </div>
  )
}

function TrialsTable({ trials }: { trials: TrialRow[] }) {
  const [selected, setSelected] = useState<TrialRow | null>(null)

  if (selected) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelected(null)}
          className="text-sm text-brand-green hover:underline flex items-center gap-1"
        >
          ← Back to Trials
        </button>
        <TrialDetailPanel trial={selected} />
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
          <tr>
            <th className="px-4 py-3 text-left">Field</th>
            <th className="px-4 py-3 text-left hidden sm:table-cell">Retailer</th>
            <th className="px-4 py-3 text-left hidden md:table-cell">Grower</th>
            <th className="px-4 py-3 text-left hidden lg:table-cell">RSM</th>
            <th className="px-4 py-3 text-center">Ph 1</th>
            <th className="px-4 py-3 text-center">Ph 2</th>
            <th className="px-4 py-3 text-center">Ph 3</th>
            <th className="px-4 py-3 text-left hidden lg:table-cell">Status</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {trials.map((trial) => {
            const p1 = (trial as any).phase1_submissions
            const p2 = (trial as any).phase2_submissions
            const p3 = (trial as any).phase3_workshops
            const retailer = (trial as any).retailers
            const grower = (trial as any).growers
            const rsm = (trial as any).users
            return (
              <tr key={trial.trial_id} className="bg-white hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{trial.field_name ?? '—'}</td>
                <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{retailer?.retailer_name ?? '—'}</td>
                <td className="px-4 py-3 text-gray-500 hidden md:table-cell">{grower?.grower_name ?? '—'}</td>
                <td className="px-4 py-3 text-gray-500 hidden lg:table-cell">{rsm?.name ?? '—'}</td>
                <td className="px-4 py-3 text-center"><QualBadge val={p1?.qualified_flag} /></td>
                <td className="px-4 py-3 text-center"><QualBadge val={p2?.qualified_flag} /></td>
                <td className="px-4 py-3 text-center"><QualBadge val={p3?.qualified_flag} /></td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                    trial.status === 'active' ? 'bg-green-50 text-green-700'
                    : trial.status === 'completed' ? 'bg-blue-50 text-blue-700'
                    : 'bg-gray-100 text-gray-500'
                  }`}>
                    {trial.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setSelected(trial)}
                    className="text-xs text-brand-green hover:underline font-medium"
                  >
                    View
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-1.5 border-b border-gray-100 last:border-0">
      <span className="text-xs text-gray-500 w-44 shrink-0">{label}</span>
      <span className="text-xs text-gray-900">{value ?? '—'}</span>
    </div>
  )
}

function CheckVal({ val }: { val: boolean | null | undefined }) {
  if (val === true) return <span className="text-green-600 font-semibold">Yes</span>
  if (val === false) return <span className="text-gray-400">No</span>
  return <span className="text-gray-300">—</span>
}

function PhotoGalleryModal({
  items,
  startIndex,
  onClose,
}: {
  items: { asset: Asset; url: string }[]
  startIndex: number
  onClose: () => void
}) {
  const [idx, setIdx] = useState(startIndex)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIdx((i) => (i + 1) % items.length)
      if (e.key === 'ArrowLeft') setIdx((i) => (i - 1 + items.length) % items.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items.length, onClose])

  const current = items[idx]
  const phaseLabel = current.asset.phase === 'phase1' ? 'Phase 1' : current.asset.phase === 'phase2' ? 'Phase 2' : 'Phase 3'

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-white/80 hover:text-white text-sm font-medium"
        >
          Close ✕
        </button>

        {/* Image */}
        <img
          src={current.url}
          alt="Field photo"
          className="w-full max-h-[80vh] object-contain rounded-lg"
        />

        {/* Caption */}
        <p className="text-center text-white/60 text-xs mt-2">
          {phaseLabel} · {idx + 1} / {items.length}
        </p>

        {/* Prev / Next */}
        {items.length > 1 && (
          <>
            <button
              onClick={() => setIdx((i) => (i - 1 + items.length) % items.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full w-10 h-10 flex items-center justify-center text-lg transition-colors"
            >
              ‹
            </button>
            <button
              onClick={() => setIdx((i) => (i + 1) % items.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full w-10 h-10 flex items-center justify-center text-lg transition-colors"
            >
              ›
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function TrialPhotosSection({ trialId }: { trialId: string }) {
  const [signedUrls, setSignedUrls] = useState<{ asset: Asset; url: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  useEffect(() => {
    async function load() {
      const phases = ['phase1', 'phase2', 'phase3'] as const
      const all: Asset[] = []
      for (const phase of phases) {
        try {
          const assets = await getAssets(trialId, phase)
          all.push(...assets)
        } catch { /* skip */ }
      }
      const signed: { asset: Asset; url: string }[] = []
      await Promise.all(
        all.map(async (asset) => {
          try {
            const url = await getSignedUrl(asset.file_url)
            signed.push({ asset, url })
          } catch { /* skip */ }
        })
      )
      setSignedUrls(signed)
      setLoading(false)
    }
    load()
  }, [trialId])

  if (loading) return <p className="text-xs text-gray-400">Loading photos…</p>
  if (signedUrls.length === 0) return <p className="text-xs text-gray-400">No photos uploaded.</p>

  const byPhase = {
    phase1: signedUrls.filter((s) => s.asset.phase === 'phase1'),
    phase2: signedUrls.filter((s) => s.asset.phase === 'phase2'),
    phase3: signedUrls.filter((s) => s.asset.phase === 'phase3'),
  }

  // Flat index mapping: each thumbnail maps to its position in signedUrls
  function globalIndex(asset: Asset) {
    return signedUrls.findIndex((s) => s.asset.asset_id === asset.asset_id)
  }

  return (
    <>
      {lightboxIndex !== null && (
        <PhotoGalleryModal
          items={signedUrls}
          startIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      <div className="space-y-4">
        {(['phase1', 'phase2', 'phase3'] as const).map((phase) => {
          const items = byPhase[phase]
          if (!items.length) return null
          const label = phase === 'phase1' ? 'Phase 1' : phase === 'phase2' ? 'Phase 2' : 'Phase 3'
          return (
            <div key={phase}>
              <p className="text-xs font-medium text-gray-500 mb-2">
                {label} · {items.length} photo{items.length !== 1 ? 's' : ''}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {items.map(({ asset, url }) => (
                  <button
                    key={asset.asset_id}
                    type="button"
                    onClick={() => setLightboxIndex(globalIndex(asset))}
                    className="aspect-square block"
                  >
                    <img
                      src={url}
                      alt="Field photo"
                      className="w-full h-full object-cover rounded-lg hover:opacity-80 transition-opacity"
                    />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function TrialDetailPanel({ trial }: { trial: TrialRow }) {
  const p1 = (trial as any).phase1_submissions
  const p2 = (trial as any).phase2_submissions
  const p3 = (trial as any).phase3_workshops
  const retailer = (trial as any).retailers
  const grower = (trial as any).growers
  const rsm = (trial as any).users

  return (
    <div className="space-y-6">
      {/* Trial info */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Trial Info</h3>
        <DetailRow label="Field name" value={trial.field_name} />
        <DetailRow label="Field location" value={trial.field_location} />
        <DetailRow label="Lat/Long" value={trial.lat_long} />
        <DetailRow label="Trial type" value={trial.trial_type} />
        <DetailRow label="Application date" value={trial.application_date} />
        <DetailRow label="Planting date" value={trial.planting_date} />
        <DetailRow label="Retailer" value={retailer ? `${retailer.retailer_name}${retailer.location_name ? ` — ${retailer.location_name}` : ''}` : null} />
        <DetailRow label="Grower" value={grower ? `${grower.grower_name}${grower.farm_name ? ` (${grower.farm_name})` : ''}` : null} />
        <DetailRow label="RSM" value={rsm?.name} />
        <DetailRow label="Status" value={trial.status} />
      </div>

      {/* Phase 1 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Phase 1
          {p1?.submitted_at && (
            <span className="ml-2 text-xs font-normal text-gray-400">
              submitted {new Date(p1.submitted_at).toLocaleDateString()}
            </span>
          )}
        </h3>
        {!p1 ? (
          <p className="text-xs text-gray-400">Not started</p>
        ) : (
          <>
            <DetailRow label="Retailer awareness" value={<CheckVal val={p1.retailer_awareness_confirmed} />} />
            <DetailRow label="Retail location confirmed" value={<CheckVal val={p1.retail_location_confirmed} />} />
            <DetailRow label="Crop specialist confirmed" value={<CheckVal val={p1.crop_specialist_confirmed} />} />
            <DetailRow label="Field location confirmed" value={<CheckVal val={p1.field_location_confirmed} />} />
            <DetailRow label="Application rate confirmed" value={<CheckVal val={p1.application_rate_confirmed} />} />
            <DetailRow label="Grower count" value={p1.grower_count} />
            <DetailRow label="Qualified" value={<QualBadge val={p1.qualified_flag} />} />
          </>
        )}
      </div>

      {/* Phase 2 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Phase 2
          {p2?.submitted_at && (
            <span className="ml-2 text-xs font-normal text-gray-400">
              submitted {new Date(p2.submitted_at).toLocaleDateString()}
            </span>
          )}
        </h3>
        {!p2 ? (
          <p className="text-xs text-gray-400">Not started</p>
        ) : (
          <>
            <DetailRow label="Visit 1 date" value={p2.visit1_date} />
            <DetailRow label="Visit 2 date" value={p2.visit2_date} />
            <DetailRow label="Photos complete" value={<CheckVal val={p2.photo_submission_complete} />} />
            <DetailRow label="Emergence check" value={<CheckVal val={p2.emergence_check_complete} />} />
            <DetailRow label="Stand count delta" value={p2.stand_count_delta} />
            <DetailRow label="Retailer observation" value={p2.retailer_observation} />
            <DetailRow label="Qualified" value={<QualBadge val={p2.qualified_flag} />} />
          </>
        )}
      </div>

      {/* Phase 3 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Phase 3 Workshop</h3>
        {!p3 ? (
          <p className="text-xs text-gray-400">Not started</p>
        ) : (
          <>
            <DetailRow label="Workshop date" value={p3.workshop_date} />
            <DetailRow label="RSM present" value={<CheckVal val={p3.rsm_present} />} />
            <DetailRow label="FSA present" value={<CheckVal val={p3.fsa_present} />} />
            <DetailRow label="Retail specialist present" value={<CheckVal val={p3.retail_specialist_present} />} />
            <DetailRow label="Grower present" value={<CheckVal val={p3.grower_present} />} />
            <DetailRow label="Results review complete" value={<CheckVal val={p3.results_review_complete} />} />
            <DetailRow label="Qualified" value={<QualBadge val={p3.qualified_flag} />} />
          </>
        )}
      </div>

      {/* Photos */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Photos</h3>
        <TrialPhotosSection trialId={trial.trial_id} />
      </div>
    </div>
  )
}

interface RsmUser {
  user_id: string
  name: string
  email: string
  territory: string | null
  status: string
}

function RsmTab({ trials, trialsLoading }: { trials: TrialRow[]; trialsLoading: boolean }) {
  const [rsms, setRsms] = useState<RsmUser[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('users')
      .select('user_id, name, email, territory, status')
      .eq('role', 'rsm')
      .order('name')
      .then(({ data }) => setRsms((data as RsmUser[]) ?? []))
      .finally(() => setLoading(false))
  }, [])

  const selected = rsms.find((r) => r.user_id === selectedId) ?? null
  const selectedTrials = selectedId ? trials.filter((t) => t.assigned_rsm_id === selectedId) : []

  if (loading) return <p className="text-gray-500 text-sm">Loading…</p>
  if (rsms.length === 0) return <p className="text-gray-400 text-sm">No RSM users yet.</p>

  if (selected) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelectedId(null)}
          className="text-sm text-brand-green hover:underline flex items-center gap-1"
        >
          ← Back to RSMs
        </button>

        <div>
          <h2 className="text-lg font-semibold text-gray-900">{selected.name}</h2>
          <p className="text-sm text-gray-500">
            {selected.email}{selected.territory ? ` · ${selected.territory}` : ''}
          </p>
        </div>

        {trialsLoading && <p className="text-gray-500 text-sm">Loading trials…</p>}
        {!trialsLoading && selectedTrials.length === 0 && (
          <p className="text-gray-400 text-sm">No trials for this RSM.</p>
        )}
        {!trialsLoading && selectedTrials.length > 0 && (
          <TrialsTable trials={selectedTrials} />
        )}
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
      {rsms.map((rsm) => {
        const trialCount = trials.filter((t) => t.assigned_rsm_id === rsm.user_id).length
        return (
          <button
            key={rsm.user_id}
            onClick={() => setSelectedId(rsm.user_id)}
            className="w-full flex items-center justify-between px-4 py-3 bg-white hover:bg-gray-50 transition-colors text-left"
          >
            <div className="min-w-0">
              <p className="font-medium text-gray-900 text-sm">
                {rsm.name}
                {rsm.status === 'inactive' && (
                  <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">inactive</span>
                )}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {rsm.email}{rsm.territory ? ` · ${rsm.territory}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0 ml-4">
              <span className="text-xs text-gray-500">{trialCount} trial{trialCount !== 1 ? 's' : ''}</span>
              <span className="text-gray-400">›</span>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function QualBadge({ val }: { val: boolean | null | undefined }) {
  if (val === true) return <span className="text-green-600 font-bold">✓</span>
  if (val === false) return <span className="text-gray-400">–</span>
  return <span className="text-gray-300">·</span>
}
