import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChange } from '../lib/auth'
import type { AppUser } from '../lib/database.types'

interface AuthContextValue {
  user: AppUser | null
  accessToken: string | null
  loading: boolean
}

const AuthContext = createContext<AuthContextValue>({ user: null, accessToken: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Hard fallback: if INITIAL_SESSION doesn't fire within 8s, unblock the UI.
    const hardTimeout = setTimeout(() => {
      console.error('Auth timeout — INITIAL_SESSION did not fire. Check Supabase config.')
      setLoading(false)
    }, 8000)

    // onAuthStateChange always fires INITIAL_SESSION from localStorage on subscribe —
    // no network request needed. Do NOT call getCurrentUser() / getSession() here
    // in parallel; that would contend on the Supabase auth lock and deadlock.
    const unsubscribe = onAuthStateChange((u, token) => {
      clearTimeout(hardTimeout)
      setUser(u)
      setAccessToken(token)
      setLoading(false)
    })

    return () => {
      clearTimeout(hardTimeout)
      unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, accessToken, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
