import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { RouteGuard } from './components/RouteGuard'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { RSMDashboard } from './pages/RSMDashboard'
import { NewTrialPage } from './pages/NewTrialPage'
import { Phase1FormPage } from './pages/Phase1FormPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { AdminDashboard } from './pages/AdminDashboard'
import { Phase2FormPage } from './pages/Phase2FormPage'
import { Phase3FormPage } from './pages/Phase3FormPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected — any logged-in user */}
          <Route
            path="/dashboard"
            element={
              <RouteGuard>
                <Layout>
                  <RSMDashboard />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/new"
            element={
              <RouteGuard>
                <Layout>
                  <NewTrialPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase1"
            element={
              <RouteGuard>
                <Layout>
                  <Phase1FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase2"
            element={
              <RouteGuard>
                <Layout>
                  <Phase2FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/trials/:trialId/phase3"
            element={
              <RouteGuard>
                <Layout>
                  <Phase3FormPage />
                </Layout>
              </RouteGuard>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <RouteGuard>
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
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
