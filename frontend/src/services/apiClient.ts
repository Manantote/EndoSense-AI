import { supabase } from '@/services/supabase'
import type { Bleeding, Entry, Fatigue, Medication } from '@/types/health'

const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || 'http://127.0.0.1:8000/api/v1').replace(/\/+$/, '')

export class ApiClientError extends Error {
  status: number
  code: string
  requestId?: string

  constructor(status: number, code: string, message: string, requestId?: string) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.requestId = requestId
  }
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function sessionFor(owner: string, onExpired: () => void) {
  if (!supabase) {
    throw new ApiClientError(503, 'auth_not_configured', 'Supabase authentication is not configured.')
  }
  const { data, error } = await supabase.auth.getSession()
  if (error && error.status !== 401 && error.status !== 403) {
    throw new ApiClientError(503, 'session_unavailable', 'Could not check your session. Please retry.')
  }
  if (error || !data.session?.access_token) {
    onExpired()
    throw new ApiClientError(401, 'not_authenticated', 'Please sign in to continue.')
  }
  if (data.session.user.id !== owner) {
    throw new ApiClientError(401, 'account_changed', 'Your account changed. Please reopen this page.')
  }
  return data.session
}

// -----------------------------------------------------------------------------
// API DTO types matching FastAPI /api/v1
// -----------------------------------------------------------------------------

export type CanonicalGoal = 'tracking' | 'assessment' | 'both'
export type OnboardingStatus = 'not_started' | 'in_progress' | 'completed'

export interface MeDto {
  user_id: string
  email: string | null
  role: string
  onboarding_status: OnboardingStatus
  onboarding_step: string | null
  goal_preference: CanonicalGoal | null
  profile_exists: boolean
}

export interface ProfileDto {
  user_id: string
  display_name: string | null
  date_of_birth: string | null
  age_years: number | null
  height_cm: number | null
  weight_kg: number | null
  timezone: string | null
  goal_preference: CanonicalGoal | null
  onboarding_status: OnboardingStatus
  onboarding_step: string | null
  onboarding_version: string
  onboarding_completed_at: string | null
  created_at: string
  updated_at: string
}

export interface OnboardingDraftDto {
  compatible: boolean
  exists: boolean
  current_step: string | null
  questionnaire_version: string | null
  schema_version: string | null
  answers: Record<string, unknown>
  skipped_question_ids: string[]
  goal_preference: CanonicalGoal | null
  updated_at: string | null
}

export interface OnboardingCompleteDto {
  status: string
  onboarding_status: string
  onboarding_completed_at: string
  goal_preference: CanonicalGoal
  questionnaire_id: string
  initial_cycle_id: string | null
  idempotency_key: string
  replayed: boolean
}

export interface DailyLogDto {
  id: string
  log_date: string
  pelvic_pain: number | null
  bleeding: 'none' | 'spotting' | 'light' | 'moderate' | 'heavy' | null
  fatigue_level: 'none' | 'mild' | 'moderate' | 'severe' | null
  fatigue: number | null
  period_started: boolean | null
  symptoms: string[] | null
  symptoms_confirmed?: boolean | null
  daily_impact: 'none' | 'a_little' | 'some' | 'a_lot' | null
  medication_taken: 'yes' | 'no' | 'prefer_not_to_answer' | null
  created_at: string
  updated_at: string
}

export interface CycleDto {
  id: string
  start_date: string
  end_date: string | null
  flow: 'spotting' | 'light' | 'moderate' | 'heavy' | null
  source: 'patient_reported' | 'onboarding' | 'imported'
  notes: string | null
  created_at: string
  updated_at: string | null
}

export interface WearableDailyDto {
  id: string
  log_date: string
  provider: string
  steps: number | null
  sleep_minutes: number | null
  resting_hr_bpm: number | null
  source_record_id: string | null
  imported_at: string
}

export interface ConsentDto {
  id: string
  purpose: 'terms_privacy' | 'research' | 'doctor_report_sharing'
  decision: 'granted' | 'declined' | 'withdrawn'
  policy_version: string
  capture_source: 'onboarding' | 'settings' | 'report_share' | 'api'
  captured_at: string
  idempotency_key: string | null
}

// -----------------------------------------------------------------------------
// Explicit canonical <-> UI label mappers (no silent defaults)
// -----------------------------------------------------------------------------

const BLEEDING_TO_UI: Record<string, Bleeding> = {
  none: 'None',
  spotting: 'Spotting',
  light: 'Light',
  moderate: 'Medium',
  heavy: 'Heavy',
}

const FATIGUE_TO_UI: Record<string, Fatigue> = {
  none: 'None',
  mild: 'Mild',
  moderate: 'Moderate',
  severe: 'Severe',
}

const IMPACT_TO_UI: Record<string, string> = {
  none: 'None',
  a_little: 'A little',
  some: 'Some',
  a_lot: 'A lot',
}

const MED_TO_UI: Record<string, Medication> = {
  yes: 'Yes',
  no: 'No',
  prefer_not_to_answer: 'Prefer not to answer',
}

const SYMPTOM_TO_UI: Record<string, string> = {
  cramps: 'Cramps',
  back_pain: 'Back pain',
  bloating: 'Bloating',
  painful_bowel_movements: 'Painful bowel movements',
  painful_urination: 'Painful urination',
  nausea: 'Nausea',
}

export function dailyLogDtoToEntry(dto: DailyLogDto): Entry {
  return {
    date: dto.log_date,
    bleeding: dto.bleeding ? (BLEEDING_TO_UI[dto.bleeding] ?? null) : null,
    pain: dto.pelvic_pain,
    symptoms: dto.symptoms?.map(code => SYMPTOM_TO_UI[code] ?? code) ?? null,
    symptomsConfirmed: dto.symptoms_confirmed ?? null,
    fatigue: dto.fatigue_level ? (FATIGUE_TO_UI[dto.fatigue_level] ?? null) : null,
    impact: dto.daily_impact ? (IMPACT_TO_UI[dto.daily_impact] ?? null) : null,
    medication: dto.medication_taken ? (MED_TO_UI[dto.medication_taken] ?? null) : null,
  }
}

export const GOAL_LABELS: Record<CanonicalGoal, string> = {
  tracking: 'Track My Health',
  assessment: 'Assess My Symptoms',
  both: 'Track and Assess',
}

// -----------------------------------------------------------------------------
// Endpoint wrappers
// -----------------------------------------------------------------------------

// Bind the initial request and every retry to the account that rendered the form.
export function createApiClient(owner: string, onExpired: () => void) {
  let refreshing: Promise<void> | undefined
  async function refresh(token: string) {
    const current = await sessionFor(owner, onExpired)
    if (current.access_token !== token || !supabase) return
    const { error, data } = await supabase.auth.refreshSession()
    if (error || !data.session) {
      if (!error || [400, 401, 403].includes(error.status ?? 0)) onExpired()
      throw new ApiClientError(401, 'refresh_failed', 'Could not renew your session. Please retry.')
    }
  }

  async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
    const { access_token: token } = await sessionFor(owner, onExpired)
    const headers = new Headers(init.headers)
    headers.set('X-UTC-Offset-Minutes', String(-new Date().getTimezoneOffset()))
    headers.set('Authorization', `Bearer ${token}`)
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }

    let response: Response
    try {
      response = await fetch(`${API_BASE}${path}`, { ...init, headers })
    } catch {
      throw new ApiClientError(0, 'network_error', 'Unable to reach the EndoSense API. Make sure the backend server is running.')
    }

    if (response.status === 401 && !retried) {
      refreshing ??= refresh(token).finally(() => { refreshing = undefined })
      await refreshing
      return request<T>(path, init, true)
    }

    if (!response.ok) {
      let code = 'request_failed'
      let message = `Request failed (${response.status}).`
      let requestId: string | undefined
      try {
        const payload = (await response.json()) as {
          error?: { code?: string; message?: string; request_id?: string }
        }
        if (payload?.error) {
          code = payload.error.code || code
          message = payload.error.message || message
          requestId = payload.error.request_id
        }
      } catch {
        // Keep default error message
      }
      throw new ApiClientError(response.status, code, message, requestId)
    }

    return (await response.json()) as T
  }

  return {
    getMe: () => request<MeDto>('/me'),
    getProfile: () => request<ProfileDto>('/patient/profile'),
    updateProfile: (payload: Record<string, unknown>) =>
      request<ProfileDto>('/patient/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    getOnboardingDraft: () => request<OnboardingDraftDto>('/patient/onboarding'),
    saveOnboardingDraft: (payload: {
      expected_updated_at: string | null
      step: string
      questionnaire_version?: string
      schema_version?: string
      answers: Record<string, unknown>
      skipped_question_ids: string[]
      goal_preference?: CanonicalGoal | null
    }) =>
      request<OnboardingDraftDto>('/patient/onboarding', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    completeOnboarding: (payload: Record<string, unknown>) =>
      request<OnboardingCompleteDto>('/patient/onboarding/complete', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getDailyLogs: (params?: { from?: string; to?: string; limit?: number; offset?: number }) => {
      const qs = new URLSearchParams()
      if (params?.from) qs.set('from', params.from)
      if (params?.to) qs.set('to', params.to)
      if (params?.limit) qs.set('limit', String(params.limit))
      if (params?.offset) qs.set('offset', String(params.offset))
      const query = qs.toString()
      return request<DailyLogDto[]>(`/patient/daily-logs${query ? `?${query}` : ''}`)
    },
    upsertDailyLog: (logDate: string, entry: Partial<Omit<Entry, 'date'>>) =>
      request<DailyLogDto>(`/patient/daily-logs/${encodeURIComponent(logDate)}`, {
        method: 'PUT',
        body: JSON.stringify({
          pelvic_pain: entry.pain,
          bleeding: entry.bleeding,
          fatigue_level: entry.fatigue,
          symptoms: entry.symptoms,
          symptoms_confirmed: entry.symptomsConfirmed,
          daily_impact: entry.impact,
          medication_taken: entry.medication,
        }),
      }),
    getCycles: (limit = 24, offset = 0) =>
      request<CycleDto[]>(`/patient/cycles?limit=${limit}&offset=${offset}`),
    createCycle: (payload: {
      start_date: string
      end_date?: string | null
      flow?: 'Spotting' | 'Light' | 'Moderate' | 'Heavy' | null
      notes?: string | null
    }) =>
      request<CycleDto>('/patient/cycles', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          source: 'patient_reported',
        }),
      }),
    getResearchStatus: () => request<{
      decision: ConsentDto['decision'] | 'unanswered' | 'unconfirmed'
      eligible: boolean
    }>('/patient/consents/research/current'),
    getConsents: (purpose?: ConsentDto['purpose']) =>
      request<ConsentDto[]>(`/patient/consents${purpose ? `?purpose=${encodeURIComponent(purpose)}` : ''}`),
    appendConsent: (payload: {
      purpose: ConsentDto['purpose']
      decision: ConsentDto['decision']
      policy_version: string
      capture_source?: ConsentDto['capture_source']
      idempotency_key?: string
    }) =>
      request<ConsentDto>('/patient/consents', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getWearables: (params?: { from?: string; to?: string; limit?: number }) => {
      const qs = new URLSearchParams()
      if (params?.from) qs.set('from', params.from)
      if (params?.to) qs.set('to', params.to)
      if (params?.limit) qs.set('limit', String(params.limit))
      const query = qs.toString()
      return request<WearableDailyDto[]>(`/patient/wearables${query ? `?${query}` : ''}`)
    },
  }
}

export type PatientApi = ReturnType<typeof createApiClient>
