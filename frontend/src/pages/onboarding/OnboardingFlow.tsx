import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WelcomeStep } from '@/components/onboarding/steps/WelcomeStep'
import { AboutStep } from '@/components/onboarding/steps/AboutStep'
import { ConsentStep } from '@/components/onboarding/steps/ConsentStep'
import { BasicInfoStep } from '@/components/onboarding/steps/BasicInfoStep'
import { MenstrualHistoryStep } from '@/components/onboarding/steps/MenstrualHistoryStep'
import { HealthQuestionsStep } from '@/components/onboarding/steps/HealthQuestionsStep'
import { GoalSelectionStep } from '@/components/onboarding/steps/GoalSelectionStep'
import { ReviewStep } from '@/components/onboarding/steps/ReviewStep'
import { CompleteStep } from '@/components/onboarding/steps/CompleteStep'
import { type PatientApi, ApiClientError, localDateKey } from '@/services/apiClient'
import { useAuth } from '@/providers/auth-context'
import {
  initialOnboardingData,
  type GoalPreference,
  type OnboardingData,
  type OnboardingStepId,
} from '@/types/onboarding'

function validDate(value: string) {
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value &&
    value >= '1900-01-01' && value <= localDateKey()
}

function parseAgeOrDob(raw: string): { age_years: number | null; date_of_birth: string | null; error?: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { age_years: null, date_of_birth: null }

  if (/^\d{1,3}$/.test(trimmed)) {
    const age = Number(trimmed)
    if (age < 10 || age > 120) {
      return { age_years: null, date_of_birth: null, error: 'Enter an age between 10 and 120.' }
    }
    return { age_years: age, date_of_birth: null }
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    if (!validDate(trimmed)) {
      return { age_years: null, date_of_birth: null, error: 'Enter a valid past date (YYYY-MM-DD).' }
    }
    return { age_years: null, date_of_birth: trimmed }
  }

  return { age_years: null, date_of_birth: null, error: 'Enter age (e.g. 24) or date of birth (YYYY-MM-DD).' }
}

function buildQuestionnaireAnswers(data: OnboardingData): {
  answers: Record<string, unknown>
  skipped: string[]
} {
  const answers: Record<string, unknown> = {}
  const skipped: string[] = []

  const setOrSkip = (key: string, value: string | number | null) => {
    if (value === null || value === '') {
      skipped.push(key)
    } else {
      answers[key] = value
    }
  }

  setOrSkip('menarche_age_years', data.firstPeriodAge.trim() ? Number(data.firstPeriodAge) : null)
  setOrSkip('last_period_start_date', data.lastPeriodDate.trim() || null)
  setOrSkip('usual_period_duration_category', data.periodDurationDays.trim() || null)
  setOrSkip('cycle_regularity', data.periodsRegular.trim() || null)
  setOrSkip('usual_cycle_length_days', data.cycleLengthDays.trim() ? Number(data.cycleLengthDays) : null)
  setOrSkip('usual_flow', data.flowLevel ? data.flowLevel.toLowerCase() : null)
  setOrSkip('has_diagnosed_condition', data.diagnosedConditions.trim() || null)
  setOrSkip('diagnosed_conditions_detail', data.diagnosedConditions === 'Yes' ? data.diagnosedConditionsDetail.trim() || null : null)
  setOrSkip('taking_medications', data.takingMedications.trim() || null)
  setOrSkip('medications_detail', data.takingMedications === 'Yes' ? data.takingMedicationsDetail.trim() || null : null)
  setOrSkip('family_history_reproductive', data.familyHistory.trim() || null)

  setOrSkip('reproductive_stage', data.reproductiveStage.trim() || null)

  // Ensure JSON object is never empty on atomic submit even if user skipped optional questions
  if (Object.keys(answers).length === 0) {
    answers.onboarding_skipped_all_optional = true
  }
  return { answers, skipped }
}

function draftAnswersToData(raw: Record<string, unknown>, goal: GoalPreference): Partial<OnboardingData> {
  const s = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string) : '')
  const n = (k: string) => (typeof raw[k] === 'number' ? String(raw[k]) : s(k))
  const flowRaw = s('usual_flow').toLowerCase()
  const flowLevel: OnboardingData['flowLevel'] =
    flowRaw === 'light' ? 'Light' : flowRaw === 'moderate' ? 'Moderate' : flowRaw === 'heavy' ? 'Heavy' : ''

  return {
    fullName: s('draft_display_name'),
    ageOrDob: s('draft_age_or_dob'),
    heightCm: n('draft_height_cm'),
    weightKg: n('draft_weight_kg'),
    termsPrivacyAccepted: raw.draft_terms_privacy_accepted === true,
    researchConsentDecision:
      raw.draft_research_consent_decision === 'granted' || raw.draft_research_consent_decision === 'declined'
        ? raw.draft_research_consent_decision
        : '',
    firstPeriodAge: n('menarche_age_years'),
    lastPeriodDate: s('last_period_start_date'),
    periodDurationDays: s('usual_period_duration_category'),
    periodsRegular: s('cycle_regularity') as OnboardingData['periodsRegular'],
    cycleLengthDays: n('usual_cycle_length_days'),
    flowLevel,
    diagnosedConditions: s('has_diagnosed_condition') as OnboardingData['diagnosedConditions'],
    diagnosedConditionsDetail: s('diagnosed_conditions_detail'),
    takingMedications: s('taking_medications') as OnboardingData['takingMedications'],
    takingMedicationsDetail: s('medications_detail'),
    familyHistory: s('family_history_reproductive') as OnboardingData['familyHistory'],

    reproductiveStage: s('reproductive_stage'),
    goalPreference: goal,
  }
}

const VALID_DRAFT_STEPS: OnboardingStepId[] = [
  'welcome', 'about', 'consent', 'basic', 'menstrual', 'health', 'goals', 'review',
]

export function OnboardingFlow({ apiClient }: { apiClient: PatientApi }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [step, setStep] = useState<OnboardingStepId>('welcome')
  const [data, setData] = useState<OnboardingData>(initialOnboardingData)
  const [errors, setErrors] = useState<Partial<Record<keyof OnboardingData, string>>>({})
  const [incompatible, setIncompatible] = useState(false)
  const [draftFailed, setDraftFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [loadingDraft, setLoadingDraft] = useState(true)
  const [draftNotice, setDraftNotice] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const checkpoint = useRef(Promise.resolve())
  const revision = useRef<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [conflict, setConflict] = useState(false)
  const conflictRef = useRef(false)
  const submitting = useRef(false)
  const saveSeqRef = useRef(0)
  const idempotencyKeyRef = useRef<string | null>(null)

  // The protected route remounts on account changes. A token refresh must not reset edits.
  const [initialName] = useState(() => user?.user_metadata?.preferred_name)
  useEffect(() => {
    let active = true
    const preferredName = typeof initialName === 'string' ? initialName.trim() : ''

    void apiClient
      .getOnboardingDraft()
      .then(draft => {
        if (!active) return
        revision.current = draft.updated_at
        if (draft.exists) {
          if (draft.compatible === false || draft.questionnaire_version !== 'v1' ||
            draft.schema_version !== 'v1' || 'family_history_detail' in draft.answers ||
            !VALID_DRAFT_STEPS.includes(draft.current_step as OnboardingStepId)) {
            setIncompatible(true)
            return
          }
          const restored = draftAnswersToData(draft.answers ?? {}, draft.goal_preference ?? '')
          setData(prev => ({
            ...prev,
            ...restored,
            fullName: restored.fullName || preferredName || prev.fullName,
          }))
          if (draft.current_step && VALID_DRAFT_STEPS.includes(draft.current_step as OnboardingStepId)) {
            setStep(draft.current_step as OnboardingStepId)
          }
          setDraftNotice('Resumed your saved onboarding progress from your account.')
        } else if (preferredName) {
          setData(prev => ({ ...prev, fullName: prev.fullName || preferredName }))
        }
      })
      .catch(() => {
        if (active) setDraftFailed(true)
      })
      .finally(() => {
        if (active) setLoadingDraft(false)
      })

    return () => {
      active = false
    }
  }, [apiClient, attempt, initialName])

  const persistCheckpoint = (nextStep: OnboardingStepId, snapshot: OnboardingData) => {
    if (nextStep === 'complete') return
    const seq = ++saveSeqRef.current
    const { answers, skipped } = buildQuestionnaireAnswers(snapshot)
    const draftPayload: Record<string, unknown> = {
      ...answers,
      draft_display_name: snapshot.fullName,
      draft_age_or_dob: snapshot.ageOrDob,
      draft_height_cm: snapshot.heightCm,
      draft_weight_kg: snapshot.weightKg,
      draft_terms_privacy_accepted: snapshot.termsPrivacyAccepted,
      draft_research_consent_decision: snapshot.researchConsentDecision,
    }
    // Read the revision when this save starts, after earlier writes have settled.
    checkpoint.current = checkpoint.current.then(async () => {
      if (conflictRef.current) return
      const saved = await apiClient.saveOnboardingDraft({
        expected_updated_at: revision.current,
        step: nextStep,
        questionnaire_version: 'v1',
        schema_version: 'v1',
        answers: draftPayload,
        skipped_question_ids: skipped,
        goal_preference: snapshot.goalPreference || null,
      })
      revision.current = saved.updated_at
      if (seq === saveSeqRef.current) setSaveFailed(false)
    }).catch(error => {
      if (error instanceof ApiClientError && error.status === 409) {
        conflictRef.current = true
        setConflict(true)
      } else if (seq === saveSeqRef.current) {
        setSaveFailed(true)
      }
    })
  }

  const goToStep = (nextStep: OnboardingStepId) => {
    if (submitting.current || conflictRef.current) return
    setStep(nextStep)
    setSubmitError(null)
    persistCheckpoint(nextStep, data)
  }

  const handleChange = <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => {
    idempotencyKeyRef.current = null
    setData(prev => {
      const next = { ...prev, [field]: value }
      if (!['Yes', 'Sometimes'].includes(next.periodsRegular)) next.cycleLengthDays = ''
      if (next.diagnosedConditions !== 'Yes') next.diagnosedConditionsDetail = ''
      if (next.takingMedications !== 'Yes') next.takingMedicationsDetail = ''
      return next
    })
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }))
    if (submitError) setSubmitError(null)
  }

  const validateBasic = (): boolean => {
    const nextErrors: Partial<Record<keyof OnboardingData, string>> = {}
    if (!data.fullName.trim()) nextErrors.fullName = 'Please enter your name.'
    if (data.fullName.trim().length > 80) nextErrors.fullName = 'Use at most 80 characters.'
    if (data.ageOrDob.trim()) {
      const parsed = parseAgeOrDob(data.ageOrDob)
      if (parsed.error) nextErrors.ageOrDob = parsed.error
    }
    if (data.heightCm.trim()) {
      const h = Number(data.heightCm)
      if (Number.isNaN(h) || h < 90 || h > 240) nextErrors.heightCm = 'Height must be 90–240 cm.'
    }
    if (data.weightKg.trim()) {
      const w = Number(data.weightKg)
      if (Number.isNaN(w) || w < 25 || w > 250) nextErrors.weightKg = 'Weight must be 25–250 kg.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const validateMenstrual = (): boolean => {
    const nextErrors: Partial<Record<keyof OnboardingData, string>> = {}
    if (data.firstPeriodAge.trim()) {
      const age = Number(data.firstPeriodAge)
      if (!Number.isInteger(age) || age < 7 || age > 25) nextErrors.firstPeriodAge = 'Age must be 7–25 years.'
    }
    if (data.lastPeriodDate.trim()) {
      if (!validDate(data.lastPeriodDate)) {
        nextErrors.lastPeriodDate = 'Last period date cannot be in the future.'
      }
    }
    if (data.cycleLengthDays.trim()) {
      const len = Number(data.cycleLengthDays)
      if (!Number.isInteger(len) || len < 15 || len > 90) {
        nextErrors.cycleLengthDays = 'Cycle length must be 15–90 days.'
      }
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!data.termsPrivacyAccepted) {
      setStep('consent')
      setSubmitError('Please accept the privacy agreement before completing onboarding.')
      return
    }
    if (!data.goalPreference) {
      setStep('goals')
      setSubmitError('Please choose a focus goal before completing onboarding.')
      return
    }
    const parsedAge = parseAgeOrDob(data.ageOrDob)
    if (parsedAge.error) {
      setStep('basic')
      setErrors({ ageOrDob: parsedAge.error })
      return
    }

    if (submitting.current || conflictRef.current) return
    submitting.current = true
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await checkpoint.current
      if (conflictRef.current) return
      const { answers, skipped } = buildQuestionnaireAnswers(data)
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID()
      }
      await apiClient.completeOnboarding({
        idempotency_key: idempotencyKeyRef.current,
        expected_updated_at: revision.current,
        display_name: data.fullName.trim(),
        age_years: parsedAge.age_years,
        date_of_birth: parsedAge.date_of_birth,
        height_cm: data.heightCm.trim() ? Number(data.heightCm) : null,
        weight_kg: data.weightKg.trim() ? Number(data.weightKg) : null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
        goal_preference: data.goalPreference,
        questionnaire_version: 'v1',
        schema_version: 'v1',
        answers,
        skipped_question_ids: skipped,
        terms_privacy_accepted: true,
        terms_policy_version: 'v1',
        research_consent_decision: data.researchConsentDecision || null,
        research_policy_version: 'v1',
        last_period_start_date: data.lastPeriodDate.trim() || null,
        usual_flow: data.flowLevel ? data.flowLevel.toLowerCase() : null,
      })
      setStep('complete')
    } catch (err) {
      // A timeout can happen after commit. Check authoritative account state
      // before offering another submission. A conflict may be another tab's data.
      if (err instanceof ApiClientError && err.status === 409) {
        setConflict(true)
        return
      }
      const me = await apiClient.getMe().catch(() => null)
      if (me?.user_id === user?.id && me?.onboarding_status === 'completed') {
        setStep('complete')
        return
      }
      if (err instanceof ApiClientError) {
        setSubmitError(err.message)
      } else {
        setSubmitError('Unable to complete onboarding. Please try again.')
      }
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  if (incompatible) {
    return <main className="route-loading"><section className="glass account-retry">
      <h1>Saved setup needs review</h1>
      <p role="alert">This version cannot safely open your saved answers. They remain unchanged. Contact the project team before continuing.</p>
    </section></main>
  }
  if (draftFailed) {
    return <main className="route-loading">
      <section className="glass account-retry">
        <h1>Could not load your progress</h1>
        <p role="alert">Check your connection and retry before continuing.</p>
        <button className="primary-button" onClick={() => {
          setDraftFailed(false)
          setLoadingDraft(true)
          setAttempt(value => value + 1)
        }}>Retry</button>
      </section>
    </main>
  }
  if (loadingDraft) {
    return (
      <main className="route-loading" role="status">
        Loading your secure onboarding progress…
      </main>
    )
  }

  if (conflict) {
    return <main className="route-loading">
      <section className="glass account-retry">
        <h1>Setup changed in another session</h1>
        <p role="alert">Saving stopped to protect your progress. Reloading opens the saved version and discards unsaved edits here.</p>
        <button type="button" className="primary-button" onClick={() => window.location.reload()}>Reload saved progress</button>
      </section>
    </main>
  }

  const renderStep = () => {
    switch (step) {
      case 'welcome':
        return <WelcomeStep onGetStarted={() => goToStep('about')} />
      case 'about':
        return <AboutStep onBack={() => goToStep('welcome')} onNext={() => goToStep('consent')} />
      case 'consent':
        return (
          <ConsentStep
            data={data}
            error={submitError ?? draftNotice ?? undefined}
            onChange={handleChange}
            onBack={() => goToStep('about')}
            onNext={() => {
              if (!data.termsPrivacyAccepted) {
                setSubmitError('Please accept the privacy agreement to continue.')
                return
              }
              goToStep('basic')
            }}
          />
        )
      case 'basic':
        return (
          <BasicInfoStep
            data={data}
            errors={errors}
            onChange={handleChange}
            onBack={() => goToStep('consent')}
            onNext={() => {
              if (validateBasic()) goToStep('menstrual')
            }}
          />
        )
      case 'menstrual':
        return (
          <MenstrualHistoryStep
            data={data}
            errors={errors}
            onChange={handleChange}
            onBack={() => goToStep('basic')}
            onNext={() => {
              if (validateMenstrual()) goToStep('health')
            }}
          />
        )
      case 'health':
        return (
          <HealthQuestionsStep
            data={data}
            onChange={handleChange}
            onBack={() => goToStep('menstrual')}
            onNext={() => goToStep('goals')}
          />
        )
      case 'goals':
        return (
          <GoalSelectionStep
            data={data}
            error={submitError ?? undefined}
            onChange={handleChange}
            onBack={() => goToStep('health')}
            onNext={() => {
              if (!data.goalPreference) {
                setSubmitError('Please select a goal to continue.')
                return
              }
              goToStep('review')
            }}
          />
        )
      case 'review':
        return (
          <ReviewStep
            data={data}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onEditStep={target => goToStep(target)}
            onBack={() => goToStep('goals')}
            onSubmit={() => void handleSubmit()}
          />
        )
      case 'complete':
        return <CompleteStep onGoToDashboard={() => navigate('/dashboard', { replace: true })} />
    }
  }

  return <>
    {saveFailed && step !== 'complete' && <div className="glass account-retry" role="alert">
      <p>Progress was not confirmed. Keep this page open and retry.</p>
      <button type="button" disabled={isSubmitting} className="text-button"
        onClick={() => persistCheckpoint(step, data)}>Retry save</button>
    </div>}
    {renderStep()}
  </>
}
