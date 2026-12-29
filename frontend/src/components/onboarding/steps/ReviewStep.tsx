import { useState } from 'react'
import { buildQuestionnaireAnswers } from '@/services/onboardingAnswers'
import { CalendarDays, Compass, Heart, Info, Pencil, ShieldCheck, User } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import { GOAL_LABELS, type CanonicalGoal } from '@/services/apiClient'
import type { OnboardingData, OnboardingStepId } from '@/types/onboarding'

interface ReviewStepProps {
  data: OnboardingData
  isSubmitting: boolean
  submitError?: string | null
  onEditStep: (step: OnboardingStepId) => void
  onBack: () => void
  onSubmit: (skipRemaining: boolean) => void
}

export function ReviewStep({
  data,
  isSubmitting,
  submitError,
  onEditStep,
  onBack,
  onSubmit,
}: ReviewStepProps) {
  const [skipRemaining, setSkipRemaining] = useState(false)
  const unanswered = buildQuestionnaireAnswers(data, true, true).skipped.length
  const conditionText =
    data.diagnosedConditions === 'Yes'
      ? data.diagnosedConditionsDetail || 'Yes (diagnosed condition)'
      : data.diagnosedConditions === 'No'
        ? 'No known conditions'
        : data.diagnosedConditions || 'Not specified'

  const medicationText =
    data.takingMedications === 'Yes'
      ? data.takingMedicationsDetail || 'Currently taking medication'
      : data.takingMedications === 'No'
        ? 'Not on any medication'
        : 'Not specified'

  const goalText = data.goalPreference
    ? GOAL_LABELS[data.goalPreference as CanonicalGoal]
    : 'Not selected'

  const researchText =
    data.researchConsentDecision === 'granted'
      ? 'Opted in (can withdraw anytime)'
      : data.researchConsentDecision === 'declined'
        ? 'Declined'
        : 'Not opted in'

  return (
    <OnboardingLayout
      step="review"
      onBack={onBack}
      onNext={() => onSubmit(skipRemaining)}
      nextLabel={submitError ? 'Retry submit' : 'Submit'}
      isSubmitting={isSubmitting}
      headerBadge={
        <div className="w-10 h-10 rounded-full bg-[#e3f0e6] border border-[#cbe0d0] text-[#173f35] grid place-items-center shadow-sm">
          <User className="w-4 h-4" />
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            Review your information
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-1">
            Please check your details before saving securely to your account.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Basic Info Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/95 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#252b28] dark:text-[var(--ink)]">
                <span className="w-7 h-7 rounded-lg bg-[#e3f0e6] text-[#357a64] grid place-items-center">
                  <User className="w-3.5 h-3.5" />
                </span>
                <span>Basic Info</span>
              </div>
              <button
                type="button"
                onClick={() => onEditStep('basic')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eff6f1] text-xs font-semibold text-[#173f35] hover:bg-[#dceee2] transition-colors"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
            <div className="text-xs text-[#536e61] dark:text-[var(--muted-text)] space-y-1.5 pt-1">
              <p>Name: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.fullName || '—'}</strong></p>
              <p>Age / DOB: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.ageOrDob || 'Not answered'}</strong></p>
              <p>Height: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.heightCm ? `${data.heightCm} cm` : 'Not answered'}</strong></p>
              <p>Weight: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.weightKg ? `${data.weightKg} kg` : 'Not answered'}</strong></p>
            </div>
          </div>

          {/* Health History Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/95 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#252b28] dark:text-[var(--ink)]">
                <span className="w-7 h-7 rounded-lg bg-[#faedf0] text-[#d07a8a] grid place-items-center">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                </span>
                <span>Health History</span>
              </div>
              <button
                type="button"
                onClick={() => onEditStep('health')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eff6f1] text-xs font-semibold text-[#173f35] hover:bg-[#dceee2] transition-colors"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
            <div className="text-xs text-[#536e61] dark:text-[var(--muted-text)] space-y-1.5 pt-1">
              <p>{conditionText}</p>
              <p>{medicationText}</p>
              {data.familyHistory && (
                <p>Family history: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.familyHistory}</strong></p>
              )}
              {data.reproductiveStage && (
                <p>Stage: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.reproductiveStage}</strong></p>
              )}
            </div>
          </div>

          {/* Menstrual History Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/95 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#252b28] dark:text-[var(--ink)]">
                <span className="w-7 h-7 rounded-lg bg-[#e3f0e6] text-[#357a64] grid place-items-center">
                  <CalendarDays className="w-3.5 h-3.5" />
                </span>
                <span>Menstrual History</span>
              </div>
              <button
                type="button"
                onClick={() => onEditStep('menstrual')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eff6f1] text-xs font-semibold text-[#173f35] hover:bg-[#dceee2] transition-colors"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#536e61] dark:text-[var(--muted-text)] pt-1">
              <p>First Period: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.firstPeriodAge ? `${data.firstPeriodAge} yrs` : 'Not answered'}</strong></p>
              <p>Last Period: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.lastPeriodDate || 'Not answered'}</strong></p>
              <p>Duration: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.periodDurationDays || 'Not answered'}</strong></p>
              <p>Flow: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.flowLevel || 'Not answered'}</strong></p>
            </div>
          </div>

          {/* Goal & Privacy Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/95 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#252b28] dark:text-[var(--ink)]">
                <span className="w-7 h-7 rounded-lg bg-[#e3f0e6] text-[#173f35] grid place-items-center">
                  <Compass className="w-3.5 h-3.5" />
                </span>
                <span>Goal &amp; Consent</span>
              </div>
              <button
                type="button"
                onClick={() => onEditStep('goals')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eff6f1] text-xs font-semibold text-[#173f35] hover:bg-[#dceee2] transition-colors"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
            <div className="text-xs text-[#536e61] dark:text-[var(--muted-text)] space-y-1.5 pt-1">
              <p>Focus: <strong className="text-[#252b28] dark:text-[var(--ink)]">{goalText}</strong></p>
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#357a64]" />
                <span>Privacy agreement: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.termsPrivacyAccepted ? 'Accepted (v1)' : 'Required'}</strong></span>
              </p>
              <button type="button" className="text-button" onClick={() => onEditStep('consent')}>
                Review privacy and research choices
              </button>
              <p>Research consent: <strong className="text-[#252b28] dark:text-[var(--ink)]">{researchText}</strong></p>
            </div>
          </div>
        </div>

        {unanswered > 0 && (
          <label className="glass flex gap-3 rounded-2xl p-4 text-sm">
            <input type="checkbox" className="accent-[var(--jade)]" checked={skipRemaining}
              disabled={isSubmitting} onChange={event => setSkipRemaining(event.target.checked)} />
            <span>Mark remaining optional questions as skipped ({unanswered})
              <small className="block mt-1">Leave unchecked to keep them unanswered. Neither choice means no symptoms.</small>
            </span>
          </label>
        )}
        {submitError && (
          <div role="alert" className="p-3.5 rounded-xl border border-[#e6b3bc] bg-[#fdf2f4] text-xs text-[#8f2d42]">
            {submitError}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-[#536e61] dark:text-[var(--muted-text)]">
          <Info className="w-4 h-4 text-[#357a64] shrink-0" />
          <span>Review your answers before submitting. You can change your research choice without changing your tracking preferences.</span>
        </div>
      </div>
    </OnboardingLayout>
  )
}
