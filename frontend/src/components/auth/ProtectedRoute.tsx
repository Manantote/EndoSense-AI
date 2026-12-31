import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/providers/auth-context'

export function ProtectedRoute() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <main className="route-loading" role="status" aria-live="polite">Checking your secure session…</main>
  if (!session) return <Navigate to="/auth/sign-in" replace state={{ from: location.pathname }} />
  return <Outlet key={session.user.id} />
}
