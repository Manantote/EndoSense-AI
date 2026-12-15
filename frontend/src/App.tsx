import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { Dashboard } from '@/pages/patient/Dashboard'
import { OnboardingFlow } from '@/pages/onboarding/OnboardingFlow'
import { isOnboardingComplete } from '@/services/onboardingStorage'

function RootRedirect() {
  return isOnboardingComplete() ? <Dashboard /> : <Navigate to="/onboarding" replace />
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/onboarding" element={<OnboardingFlow />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}
