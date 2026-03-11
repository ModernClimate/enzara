import { supabase } from './supabase'
import type { Phase } from './database.types'

export interface Asset {
  asset_id: string
  trial_id: string
  phase: Phase
  asset_type: string
  capture_date: string | null
  uploaded_by: string
  file_url: string  // storage path: {trialId}/{phase}/{assetId}.jpg
  caption: string | null
  created_at: string
}

// ─── Compression ─────────────────────────────────────────────

/**
 * Compresses a File to stay under maxSizeMB using a canvas resize.
 * Returns the original file if it's already small enough.
 */
export async function compressImage(file: File, maxSizeMB = 5): Promise<File> {
  if (file.size <= maxSizeMB * 1024 * 1024) return file

  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      const canvas = document.createElement('canvas')
      const scale = Math.sqrt((maxSizeMB * 1024 * 1024) / file.size)
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)

      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url)
          if (!blob) return reject(new Error('Compression failed'))
          resolve(new File([blob], file.name, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.85,
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image for compression'))
    }

    img.src = url
  })
}

// ─── Upload ───────────────────────────────────────────────────

/**
 * Compresses (if needed), uploads to Supabase Storage, and writes
 * a row into the assets table.
 * Stores the storage path (not a public URL) in file_url.
 * Returns the created Asset.
 */
export async function uploadPhoto(
  file: File,
  trialId: string,
  phase: Phase,
  userId: string,
  onProgress?: (pct: number) => void,
): Promise<Asset> {
  // Compress first
  onProgress?.(5)
  const compressed = await compressImage(file)
  onProgress?.(20)

  const assetId = crypto.randomUUID()
  const storagePath = `${trialId}/${phase}/${assetId}.jpg`

  const { error: uploadError } = await supabase.storage
    .from('trial-assets')
    .upload(storagePath, compressed, { contentType: 'image/jpeg', upsert: false })

  if (uploadError) throw uploadError
  onProgress?.(80)

  const captureDate = new Date().toISOString().split('T')[0]

  const { data, error: dbError } = await supabase
    .from('assets')
    .insert({
      asset_id: assetId,
      trial_id: trialId,
      phase,
      asset_type: 'photo',
      capture_date: captureDate,
      uploaded_by: userId,
      file_url: storagePath,   // store path; sign on display
    })
    .select()
    .single()

  if (dbError) throw dbError
  onProgress?.(100)

  return data as Asset
}

// ─── Signed URL ───────────────────────────────────────────────

/** Creates a 1-hour signed URL for displaying a private bucket object. */
export async function getSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('trial-assets')
    .createSignedUrl(storagePath, 3600)

  if (error || !data) throw error ?? new Error('Failed to sign URL')
  return data.signedUrl
}

// ─── Fetch ────────────────────────────────────────────────────

export async function getAssets(trialId: string, phase: Phase): Promise<Asset[]> {
  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('trial_id', trialId)
    .eq('phase', phase)
    .order('created_at')

  if (error) throw error
  return data as Asset[]
}

export async function getPhotoCount(trialId: string, phase: Phase): Promise<number> {
  const { count, error } = await supabase
    .from('assets')
    .select('*', { count: 'exact', head: true })
    .eq('trial_id', trialId)
    .eq('phase', phase)

  if (error) throw error
  return count ?? 0
}

// ─── Delete ───────────────────────────────────────────────────

export async function deletePhoto(asset: Asset): Promise<void> {
  const path = asset.file_url  // already stored as the path

  await supabase.storage.from('trial-assets').remove([path])
  await supabase.from('assets').delete().eq('asset_id', asset.asset_id)
}
