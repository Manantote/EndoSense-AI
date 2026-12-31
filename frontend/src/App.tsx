import { Suspense, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import { useAuth } from '@/providers/auth-context'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { AuthenticationExperience } from '@/pages/auth/AuthenticationExperience'
import { AuthCallback } from '@/pages/auth/AuthCallback'
import { PasswordReset } from '@/pages/auth/PasswordReset'
import { OnboardingFlow } from '@/pages/onboarding/OnboardingFlow'
import { Dashboard } from '@/pages/patient/Dashboard'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { createApiClient, type OnboardingStatus } from '@/services/apiClient'

function PatientGate({ page }: { page: 'home' | 'onboarding' | 'dashboard' }) {
  const { user, expireSession } = useAuth()
  // ProtectedRoute keys this entire subtree by authenticated user.
  const owner = user!.id
  const apiClient = useMemo(() => createApiClient(owner, () => expireSession(owner)), [owner, expireSession])
  const [status, setStatus] = useState<OnboardingStatus | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void apiClient.getMe().then(me => {
      if (!active) return
      if (me.user_id !== owner) {
        setFailed(true)
        return
      }
      setStatus(me.onboarding_status)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [apiClient, owner, attempt])

  if (failed) {
    return (
      <main className="route-loading">
        <section className="glass account-retry">
          <h1>Could not load your account</h1>
          <p role="alert">We couldn’t verify your account. Check your connection and retry.</p>
          <button className="primary-button" type="button" onClick={() => {
            setFailed(false)
            setAttempt(value => value + 1)
          }}>Retry</button>
          <SignOutButton />
        </section>
      </main>
    )
  }
  if (!status) return <main className="route-loading" role="status">Checking your secure session…</main>
  const destination = status === 'completed' ? 'dashboard' : 'onboarding'
  if (page !== destination) return <Navigate to={`/${destination}`} replace />
  if (page === 'dashboard') return <Dashboard apiClient={apiClient} />
  return (
    <div className="setup-session">
      <div className="setup-actions"><SignOutButton /></div>
      <OnboardingFlow apiClient={apiClient} />
    </div>
  )
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="route-loading" role="status">Loading your space…</div>}>
            <Routes>
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/auth/reset-password" element={<PasswordReset />} />
              <Route path="/auth/*" element={<AuthenticationExperience />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/" element={<PatientGate key="home" page="home" />} />
                <Route path="/onboarding" element={<PatientGate key="onboarding" page="onboarding" />} />
                <Route path="/dashboard" element={<PatientGate key="dashboard" page="dashboard" />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
