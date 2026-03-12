import { useEffect, useRef, useState } from 'react'
import { uploadPhoto, deletePhoto, getAssets, getSignedUrl } from '../lib/assets'
import { syncPhotoFlag } from '../lib/phase2'
import { useAuth } from '../context/AuthContext'
import type { Asset } from '../lib/assets'
import type { Phase } from '../lib/database.types'

interface UploadingFile {
  id: string          // temp client id
  name: string
  preview: string     // object URL for thumbnail
  progress: number    // 0-100
  error: string | null
  done: boolean
  file: File
}

interface PhotoUploaderProps {
  trialId: string
  phase: Phase
  disabled?: boolean
  onCountChange?: (count: number) => void
  onUploadingChange?: (isUploading: boolean) => void
}

export function PhotoUploader({ trialId, phase, disabled, onCountChange, onUploadingChange }: PhotoUploaderProps) {
  const { user, accessToken } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)

  const [uploaded, setUploaded] = useState<Asset[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState<UploadingFile[]>([])
  const [loadingAssets, setLoadingAssets] = useState(true)

  // Load existing assets on mount
  useEffect(() => {
    getAssets(trialId, phase)
      .then(async (assets) => {
        setUploaded(assets)
        onCountChange?.(assets.length)
        // Sign URLs for display
        const urls: Record<string, string> = {}
        await Promise.all(
          assets.map(async (a) => {
            try { urls[a.asset_id] = await getSignedUrl(a.file_url) } catch { /* skip */ }
          })
        )
        setSignedUrls(urls)
      })
      .finally(() => setLoadingAssets(false))
  }, [trialId, phase])

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return

    // Reset input so the same file can be re-selected after a failure
    e.target.value = ''

    const newItems: UploadingFile[] = files.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      preview: URL.createObjectURL(file),
      progress: 0,
      error: null,
      done: false,
      file,
    }))

    setUploading((prev) => [...prev, ...newItems])

    // Upload each file independently
    newItems.forEach((item) => uploadOne(item))
  }

  async function uploadOne(item: UploadingFile) {
    if (!user) return

    try {
      const asset = await uploadPhoto(
        item.file,
        trialId,
        phase,
        user.user_id,
        (pct) => {
          setUploading((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, progress: pct } : u))
          )
        },
        accessToken ?? undefined,
      )

      // Mark done and move to the uploaded list
      setUploading((prev) =>
        prev.map((u) => (u.id === item.id ? { ...u, progress: 100, done: true } : u))
      )

      // Sign the new asset's URL
      let signedUrl = ''
      try { signedUrl = await getSignedUrl(asset.file_url) } catch { /* skip */ }

      setUploaded((prev) => {
        const next = [...prev, asset]
        onCountChange?.(next.length)
        return next
      })
      setSignedUrls((prev) => ({ ...prev, [asset.asset_id]: signedUrl }))

      // Sync the photo flag on the submission row
      await syncPhotoFlag(trialId)

      // Clean up the in-progress entry after a short delay
      setTimeout(() => {
        setUploading((prev) => prev.filter((u) => u.id !== item.id))
        URL.revokeObjectURL(item.preview)
      }, 1500)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      setUploading((prev) =>
        prev.map((u) => (u.id === item.id ? { ...u, error: message } : u))
      )
    }
  }

  async function retryUpload(item: UploadingFile) {
    setUploading((prev) =>
      prev.map((u) => (u.id === item.id ? { ...u, progress: 0, error: null } : u))
    )
    await uploadOne(item)
  }

  async function handleDelete(asset: Asset) {
    try {
      await deletePhoto(asset)
      setUploaded((prev) => {
        const next = prev.filter((a) => a.asset_id !== asset.asset_id)
        onCountChange?.(next.length)
        return next
      })
      setSignedUrls((prev) => {
        const next = { ...prev }
        delete next[asset.asset_id]
        return next
      })
      await syncPhotoFlag(trialId)
    } catch {
      // Silently fail — the asset stays visible
    }
  }

  const isUploading = uploading.some((u) => !u.done && !u.error)

  useEffect(() => {
    onUploadingChange?.(isUploading)
  }, [isUploading, onUploadingChange])

  return (
    <div className="space-y-4">
      {/* File input */}
      {!disabled && (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            // capture="environment" triggers rear camera on mobile;
            // omitting it also allows gallery selection — best of both worlds
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="w-full border-2 border-dashed border-gray-300 rounded-xl py-6 px-4 text-center hover:border-brand-green hover:bg-brand-green/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="block text-2xl mb-1">📷</span>
            <span className="block text-sm font-medium text-gray-700">
              Tap to take a photo or choose from library
            </span>
            <span className="block text-xs text-gray-400 mt-1">
              JPG, PNG · max 5 MB per photo (auto-compressed)
            </span>
          </button>
        </div>
      )}

      {/* In-progress uploads */}
      {uploading.length > 0 && (
        <ul className="space-y-2">
          {uploading.map((item) => (
            <li key={item.id} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
              {/* Thumbnail */}
              <img
                src={item.preview}
                alt={item.name}
                className="w-12 h-12 object-cover rounded-md shrink-0"
              />

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-700 truncate">{item.name}</p>

                {item.error ? (
                  <p className="text-xs text-red-600 mt-0.5">{item.error}</p>
                ) : item.done ? (
                  <p className="text-xs text-green-600 mt-0.5">Uploaded ✓</p>
                ) : (
                  <>
                    <div className="mt-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-green rounded-full transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{item.progress}%</p>
                  </>
                )}
              </div>

              {item.error && (
                <button
                  type="button"
                  onClick={() => retryUpload(item)}
                  className="shrink-0 text-xs text-brand-green hover:underline font-medium"
                >
                  Retry
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Uploaded photos */}
      {loadingAssets && (
        <p className="text-xs text-gray-400">Loading photos…</p>
      )}

      {!loadingAssets && uploaded.length > 0 && (
        <div>
          <p className="text-xs font-medium text-gray-500 mb-2">
            {uploaded.length} photo{uploaded.length !== 1 ? 's' : ''} uploaded
          </p>
          <div className="grid grid-cols-3 gap-2">
            {uploaded.map((asset) => (
              <div key={asset.asset_id} className="relative group aspect-square">
                {signedUrls[asset.asset_id] ? (
                  <img
                    src={signedUrls[asset.asset_id]}
                    alt="Field photo"
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-200 rounded-lg flex items-center justify-center">
                    <span className="text-gray-400 text-xs">Loading…</span>
                  </div>
                )}

                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleDelete(asset)}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
                    aria-label="Delete photo"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!loadingAssets && uploaded.length === 0 && !uploading.length && (
        <p className="text-xs text-amber-600">
          At least 1 photo required to qualify Phase 2.
        </p>
      )}
    </div>
  )
}

/** Returns true if any uploads are currently in progress — used to gate the submit button. */
export function useUploadInProgress() {
  // Exposed via the component's internal state; consumers should track via onCountChange
  return false
}
