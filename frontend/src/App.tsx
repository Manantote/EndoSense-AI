import { Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import { useAuth } from '@/providers/auth-context'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { AuthenticationExperience } from '@/pages/auth/AuthenticationExperience'
import { AuthCallback } from '@/pages/auth/AuthCallback'
import { PasswordReset } from '@/pages/auth/PasswordReset'

function HomeRedirect() {
  const { session, loading } = useAuth()
  if (loading) return <main className="route-loading" role="status">Checking your secure session…</main>
  return <Navigate to={session ? '/onboarding' : '/auth/sign-in'} replace />
}

function AuthenticatedEntry() {
  const { user, signOut } = useAuth()
  const preferredName = typeof user?.user_metadata?.preferred_name === 'string' ? user.user_metadata.preferred_name : ''
  return <main className="auth-page"><section className="auth-shell glass auth-form-panel">
    <h1>{preferredName ? `Welcome, ${preferredName}.` : 'Your account is ready.'}</h1>
    <p>Your account is signed in. Patient setup will continue when secure, server-backed onboarding is available.</p>
    <button className="auth-secondary" onClick={() => void signOut().catch(() => {})}>Sign out</button>
  </section></main>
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
                <Route path="/onboarding" element={<AuthenticatedEntry />} />
                <Route path="/dashboard" element={<AuthenticatedEntry />} />
              </Route>
              <Route path="*" element={<Navigate to="/auth/sign-in" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
