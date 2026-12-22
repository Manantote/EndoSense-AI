import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { OnboardingData, ResearchConsentDecision } from '@/types/onboarding'

interface ConsentStepProps {
  data: OnboardingData
  error?: string
  onChange: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void
  onBack: () => void
  onNext: () => void
}

export function ConsentStep({ data, error, onChange, onBack, onNext }: ConsentStepProps) {
  const pillClass = (active: boolean) =>
    `min-h-[42px] px-5 py-2 rounded-full text-xs font-semibold border transition-all ${
      active
        ? 'bg-[#173f35] text-white border-[#173f35] shadow-[0_4px_12px_rgba(23,63,53,0.18)]'
        : 'bg-white dark:bg-[var(--surface)] text-[#252b28] dark:text-[var(--ink)] border-[#d7e4d9] hover:bg-[#eff5f0]'
    }`

  return (
    <OnboardingLayout
      stepIndex={1}
      totalSteps={7}
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!data.termsPrivacyAccepted}
      headerBadge={
        <div className="w-10 h-10 rounded-full bg-[#e3f0e6] border border-[#cbe0d0] text-[#173f35] grid place-items-center shadow-sm">
          <ShieldCheck className="w-4 h-4" />
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            Your privacy &amp; choices
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-1.5">
            Your health records stay tied only to your authenticated account with database-level privacy controls.
          </p>
        </div>

        <label className="flex items-start gap-3 p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] cursor-pointer">
          <input
            type="checkbox"
            checked={data.termsPrivacyAccepted}
            onChange={e => onChange('termsPrivacyAccepted', e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#173f35] rounded"
          />
          <span className="text-sm text-[#252b28] dark:text-[var(--ink)] leading-relaxed">
            <strong>I accept the EndoSense Privacy Agreement (v1).</strong>{' '}
            <span className="text-[#536e61] dark:text-[var(--muted-text)]">
              I understand EndoSense AI is a personal tracking tool, not a medical diagnosis or treatment service.
            </span>
          </span>
        </label>

        <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#e3f0e6] text-[#173f35] grid place-items-center shrink-0">
              <LockKeyhole className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#252b28] dark:text-[var(--ink)]">
                Optional research participation
              </p>
              <p className="text-xs text-[#536e61] dark:text-[var(--muted-text)]">
                Completely separate from ordinary app use. Declining will never limit tracking or summaries.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5" role="group" aria-label="Optional research participation">
            {(
              [
                { value: 'granted', label: 'Opt in to research' },
                { value: 'declined', label: 'Decline for now' },
              ] as { value: ResearchConsentDecision; label: string }[]
            ).map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={data.researchConsentDecision === option.value}
                onClick={() =>
                  onChange(
                    'researchConsentDecision',
                    data.researchConsentDecision === option.value ? '' : option.value,
                  )
                }
                className={pillClass(data.researchConsentDecision === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#6d8779]">
            You can grant or withdraw research permission at any time later. Leaving this unanswered does not opt you in.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[var(--destructive)] font-medium">
            {error}
          </p>
        )}
      </div>
    </OnboardingLayout>
  )
}
