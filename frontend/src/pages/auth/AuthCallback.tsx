import { Navigate, Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/providers/auth-context'

export function AuthCallback() {
  const { session, loading } = useAuth()
  const [params] = useSearchParams()
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const hasCallbackError = ['error', 'error_description', 'error_code'].some(key => params.has(key) || hashParams.has(key))

  if (loading && !hasCallbackError) return <main className="route-loading" role="status">Confirming your email…</main>
  if (session && !hasCallbackError) return <Navigate to="/onboarding" replace />

  return <main className="auth-page"><section className="auth-shell glass auth-face-front auth-form-panel" role="status">
    <h1>{hasCallbackError ? 'This link could not be confirmed.' : 'Email link processed.'}</h1>
    <p>{hasCallbackError ? 'The link may have expired. Request a new verification email and try again.' : 'Sign in to continue to your account.'}</p>
    <Link className="auth-secondary" to="/auth/sign-in">Return to sign in</Link>
  </section></main>
}
