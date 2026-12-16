import { Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { AuthenticationExperience } from '@/pages/auth/AuthenticationExperience'

function ProtectedPreviewRoute() {
  return <Navigate to="/auth/sign-in" replace />
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="route-loading" role="status">Loading your space…</div>}>
        <Routes>
          <Route path="/" element={<Navigate to="/auth/sign-in" replace />} />
          <Route path="/auth/*" element={<AuthenticationExperience />} />
          <Route path="/onboarding" element={<ProtectedPreviewRoute />} />
          <Route path="/dashboard" element={<ProtectedPreviewRoute />} />
          <Route path="*" element={<Navigate to="/auth/sign-in" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  )
}
