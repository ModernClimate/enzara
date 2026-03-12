import { supabase } from './supabase'
import type { AppUser } from './database.types'
import type { Session } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

/**
 * Fetch the public.users profile using raw fetch + the session token.
 *
 * MUST NOT use supabase.from() here — the Supabase JS client calls getSession()
 * before every request to attach the auth header, but onAuthStateChange holds
 * the auth lock for the duration of its async callback. Any concurrent
 * supabase.from() call (auto-save, inserts, etc.) will deadlock waiting for
 * that lock. Raw fetch bypasses the lock entirely.
 */
async function fetchProfile(session: Session): Promise<AppUser> {
  const fallback: AppUser = {
    user_id: session.user.id,
    email: session.user.email ?? '',
    name: session.user.user_metadata?.name ?? session.user.email ?? '',
    role: 'rsm',
    territory: null,
    status: 'active',
    created_at: session.user.created_at,
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?select=user_id,name,email,role,territory,status,created_at&user_id=eq.${session.user.id}&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
          Accept: 'application/json',
        },
      },
    )
    if (res.ok) {
      const rows: AppUser[] = await res.json()
      if (rows.length) return rows[0]
    }
  } catch {
    console.warn('Could not load user profile from public.users')
  }

  return fallback
}

/**
 * Returns the full user profile for the current session, or null if not
 * logged in. Safe to call outside of auth event handlers.
 */
export async function getCurrentUser(): Promise<AppUser | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null
  return fetchProfile(session)
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  if (error) throw error
}

/**
 * Subscribe to auth state changes. Returns the unsubscribe function.
 *
 * Uses the session passed directly to the handler — does NOT call
 * getSession() inside the callback, which would deadlock on the auth lock.
 */
export function onAuthStateChange(
  callback: (user: AppUser | null, accessToken: string | null) => void,
): () => void {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
    if (!session) {
      callback(null, null)
      return
    }
    // Use fetchProfile(session) — NOT getCurrentUser() — to avoid calling
    // getSession() while the auth lock is already held by this handler.
    const user = await fetchProfile(session)
    callback(user, session.access_token)
  })
  return () => subscription.unsubscribe()
}
