import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../lib/database.types'
import { useState, useEffect } from 'react'

interface RouteGuardProps {
  children: React.ReactNode
  requiredRole?: UserRole
}

export function RouteGuard({ children, requiredRole }: RouteGuardProps) {
  const { user, loading } = useAuth()
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (!loading) return
    const t = setTimeout(() => setTimedOut(true), 9000)
    return () => clearTimeout(t)
  }, [loading])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        {timedOut ? (
          <div className="text-center max-w-sm">
            <p className="text-red-600 font-medium mb-2">Could not connect to the database</p>
            <p className="text-gray-500 text-sm mb-4">
              Check that your Supabase project is active and your <code>.env</code> credentials are correct.
              Open the browser console (F12) for more detail.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="text-sm text-brand-green hover:underline"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="text-gray-400 text-sm">Loading…</div>
        )}
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
  }

  return <>{children}</>
}
