import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { RouteGuard } from './components/RouteGuard'
import { useAuth } from './context/AuthContext'

function RoleRedirect() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
}
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { RSMDashboard } from './pages/RSMDashboard'
import { NewTrialPage } from './pages/NewTrialPage'
import { Phase1FormPage } from './pages/Phase1FormPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { AdminDashboard } from './pages/AdminDashboard'
import { Phase2FormPage } from './pages/Phase2FormPage'
import { Phase3FormPage } from './pages/Phase3FormPage'
import { TrialDetailPage } from './pages/TrialDetailPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* RSM only */}
          <Route
            path="/dashboard"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <RSMDashboard />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/new"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <NewTrialPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <TrialDetailPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase1"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <Phase1FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase2"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <Phase2FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase3"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <Phase3FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <RouteGuard requiredRole="rsm">
                <Layout>
                  <LeaderboardPage />
                </Layout>
              </RouteGuard>
            }
          />

          {/* Admin only */}
          <Route
            path="/admin"
            element={
              <RouteGuard requiredRole="admin">
                <Layout>
                  <AdminDashboard />
                </Layout>
              </RouteGuard>
            }
          />

          {/* Fallback */}
          <Route path="/" element={<RoleRedirect />} />
          <Route path="*" element={<RoleRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
