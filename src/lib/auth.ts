import { supabase } from './supabase'
import type { AppUser } from './database.types'
import type { Session } from '@supabase/supabase-js'

/**
 * Fetch the public.users profile for a given auth session.
 * Accepts the session directly to avoid calling getSession() inside
 * an onAuthStateChange handler (which would deadlock on the auth lock).
 */
async function fetchProfile(session: Session): Promise<AppUser> {
  const { data: user, error } = await supabase
    .from('users')
    .select('user_id, name, email, role, territory, status, created_at')
    .eq('user_id', session.user.id)
    .single()

  if (error || !user) {
    console.warn('Could not load user profile from public.users:', error?.message)
    // Fall back to auth session data so the user is not bounced to /login.
    return {
      user_id: session.user.id,
      email: session.user.email ?? '',
      name: session.user.user_metadata?.name ?? session.user.email ?? '',
      role: 'rsm',
      territory: null,
      status: 'active',
      created_at: session.user.created_at,
    }
  }

  return user as AppUser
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
  callback: (user: AppUser | null) => void,
): () => void {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
    if (!session) {
      callback(null)
      return
    }
    // Use fetchProfile(session) — NOT getCurrentUser() — to avoid calling
    // getSession() while the auth lock is already held by this handler.
    const user = await fetchProfile(session)
    callback(user)
  })
  return () => subscription.unsubscribe()
}
