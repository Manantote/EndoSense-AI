import type { OnboardingData } from '@/types/onboarding'

const COMPLETION_KEY = 'endosense_onboarding_complete'
const DRAFT_KEY = 'endosense_onboarding_draft'

export function isOnboardingComplete(): boolean {
  try {
    return window.localStorage.getItem(COMPLETION_KEY) === 'true'
  } catch {
    return false
  }
}

export function markOnboardingComplete(): void {
  try {
    window.localStorage.setItem(COMPLETION_KEY, 'true')
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function loadOnboardingDraft(): Partial<OnboardingData> | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as Partial<OnboardingData>) : null
  } catch {
    return null
  }
}

export function saveOnboardingDraft(data: OnboardingData): void {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Prototype submission handler.
 * In production, replace with an authenticated POST request to the backend API
 * (e.g. POST /api/v1/patient/onboarding) over HTTPS.
 */
export async function submitOnboardingData(data: OnboardingData): Promise<void> {
  if (!data.fullName.trim()) {
    throw new Error('Name is required to complete onboarding.')
  }
  await new Promise(resolve => window.setTimeout(resolve, 350))
  markOnboardingComplete()
}
