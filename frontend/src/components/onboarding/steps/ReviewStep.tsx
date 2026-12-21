import { CalendarDays, Heart, Info, Pencil, User } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { OnboardingData, OnboardingStepId } from '@/types/onboarding'

interface ReviewStepProps {
  data: OnboardingData
  isSubmitting: boolean
  onEditStep: (step: OnboardingStepId) => void
  onBack: () => void
  onSubmit: () => void
}

export function ReviewStep({
  data,
  isSubmitting,
  onEditStep,
  onBack,
  onSubmit,
}: ReviewStepProps) {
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

  return (
    <OnboardingLayout
      stepIndex={5}
      onBack={onBack}
      onNext={onSubmit}
      nextLabel="Submit"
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
            Please check your details before submitting.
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
              <p>Age / DOB: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.ageOrDob || '—'}</strong></p>
              <p>Height: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.heightCm ? `${data.heightCm} cm` : '—'}</strong></p>
              <p>Weight: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.weightKg ? `${data.weightKg} kg` : '—'}</strong></p>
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
          <div className="sm:col-span-2 p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/95 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-2.5">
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#536e61] dark:text-[var(--muted-text)] pt-1">
              <p>First Period: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.firstPeriodAge ? `${data.firstPeriodAge} yrs` : '—'}</strong></p>
              <p>Last Period: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.lastPeriodDate || '—'}</strong></p>
              <p>Duration: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.periodDurationDays || '—'}</strong></p>
              <p>Flow: <strong className="text-[#252b28] dark:text-[var(--ink)]">{data.flowLevel || '—'}</strong></p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#536e61] dark:text-[var(--muted-text)]">
          <Info className="w-4 h-4 text-[#357a64] shrink-0" />
          <span>You can edit any information if needed</span>
        </div>
      </div>
    </OnboardingLayout>
  )
}
