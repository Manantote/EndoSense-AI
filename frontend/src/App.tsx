import { Suspense, useCallback, useEffect, useState } from 'react'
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
import { apiClient, type OnboardingStatus } from '@/services/apiClient'

function useOnboardingStatus() {
  const { session, user, loading: authLoading } = useAuth()
  const [status, setStatus] = useState<OnboardingStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const refresh = useCallback(() => {
    setReloadTick(t => t + 1)
  }, [])

  useEffect(() => {
    if (authLoading || !session) return
    let active = true
    apiClient
      .getMe()
      .then(me => {
        if (!active) return
        setStatus(me.onboarding_status)
        setApiError(null)
      })
      .catch(err => {
        if (!active) return
        setApiError(err instanceof Error ? err.message : 'Unable to reach EndoSense API.')
        setStatus(null)
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [authLoading, session, user?.id, reloadTick])

  const effectiveStatus = session ? status : null
  const effectiveError = session ? apiError : null
  const effectiveChecking = Boolean(session) && !authLoading && (checking || (effectiveStatus === null && effectiveError === null))

  return {
    session,
    user,
    authLoading,
    status: effectiveStatus,
    checking: effectiveChecking,
    apiError: effectiveError,
    refresh,
    setStatus,
  }
}

function HomeRedirect() {
  const { session, authLoading, status, checking, apiError, refresh } = useOnboardingStatus()
  if (authLoading || checking) {
    return <main className="route-loading" role="status">Checking your secure session…</main>
  }
  if (!session) return <Navigate to="/auth/sign-in" replace />
  if (apiError) {
    return (
      <main className="auth-page">
        <section className="auth-shell glass auth-form-panel">
          <h1>Could not load your account</h1>
          <p role="alert">{apiError}</p>
          <button className="auth-primary" type="button" onClick={() => void refresh()}>Retry</button>
        </section>
      </main>
    )
  }
  return <Navigate to={status === 'completed' ? '/dashboard' : '/onboarding'} replace />
}

function OnboardingGate() {
  const { status, checking, setStatus } = useOnboardingStatus()
  const [showComplete, setShowComplete] = useState(false)
  if (checking && status === null) {
    return <main className="route-loading" role="status">Checking your onboarding status…</main>
  }
  if (status === 'completed' && !showComplete) {
    return <Navigate to="/dashboard" replace />
  }
  return (
    <OnboardingFlow
      onCompleted={() => {
        setShowComplete(true)
        setStatus('completed')
      }}
    />
  )
}

function DashboardGate() {
  const { user, status, checking, apiError, refresh } = useOnboardingStatus()
  if (checking && status === null) {
    return <main className="route-loading" role="status">Loading your space…</main>
  }
  if (apiError) {
    return (
      <main className="auth-page">
        <section className="auth-shell glass auth-form-panel">
          <h1>Connection interrupted</h1>
          <p role="alert">{apiError}</p>
          <button className="auth-primary" type="button" onClick={() => void refresh()}>Retry</button>
        </section>
      </main>
    )
  }
  if (status !== null && status !== 'completed') {
    return <Navigate to="/onboarding" replace />
  }
  return <Dashboard key={user?.id ?? 'anon'} />
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="route-loading" role="status">Loading your space…</div>}>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/auth/reset-password" element={<PasswordReset />} />
              <Route path="/auth/*" element={<AuthenticationExperience />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/onboarding" element={<OnboardingGate />} />
                <Route path="/dashboard" element={<DashboardGate />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
