import { Activity, Compass, Sparkles } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { GoalPreference, OnboardingData } from '@/types/onboarding'

interface GoalSelectionStepProps {
  data: OnboardingData
  error?: string
  onChange: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void
  onBack: () => void
  onNext: () => void
}

const GOALS: {
  id: Exclude<GoalPreference, ''>
  title: string
  description: string
  icon: typeof Activity
  iconBg: string
}[] = [
  {
    id: 'tracking',
    title: 'Track My Health',
    description: 'Log daily symptoms, cycle dates, bleeding, fatigue, and view personal trends.',
    icon: Activity,
    iconBg: 'bg-[#e3f0e6] text-[#173f35]',
  },
  {
    id: 'assessment',
    title: 'Assess My Symptoms',
    description: 'Focus on structured symptom history and descriptive summaries (ML assessment pending validation).',
    icon: Sparkles,
    iconBg: 'bg-[#f5e4e7] text-[#b77382]',
  },
  {
    id: 'both',
    title: 'Track and Assess',
    description: 'Combine ongoing daily tracking with structured symptom history in one account.',
    icon: Compass,
    iconBg: 'bg-[#e5f1eb] text-[#357a64]',
  },
]

export function GoalSelectionStep({ data, error, onChange, onBack, onNext }: GoalSelectionStepProps) {
  return (
    <OnboardingLayout
      stepIndex={5}
      totalSteps={7}
      onBack={onBack}
      onNext={onNext}
      nextDisabled={!data.goalPreference}
      headerBadge={
        <div className="w-10 h-10 rounded-full bg-[#e3f0e6] border border-[#cbe0d0] text-[#173f35] grid place-items-center shadow-sm">
          <Compass className="w-4 h-4" />
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            What would you like to focus on?
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-1.5">
            One account supports all goals. You can change this preference anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" role="radiogroup" aria-label="Tracking goal preference">
          {GOALS.map(goal => {
            const Icon = goal.icon
            const selected = data.goalPreference === goal.id
            return (
              <button
                key={goal.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange('goalPreference', goal.id)}
                className={`text-left p-4 sm:p-5 rounded-2xl border transition-all flex flex-col gap-3 ${
                  selected
                    ? 'border-[#173f35] bg-[#eef6f0] dark:bg-[var(--surface)] ring-2 ring-[#a8d8c0]/60 shadow-[0_8px_20px_rgba(23,63,53,0.12)]'
                    : 'border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] hover:bg-[#f6faf7] shadow-[0_4px_14px_rgba(23,63,53,0.035)]'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${goal.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="font-['Manrope_Variable',Manrope,sans-serif] text-sm font-extrabold text-[#252b28] dark:text-[var(--ink)]">
                    {goal.title}
                  </div>
                  <p className="text-xs text-[#536e61] dark:text-[var(--muted-text)] leading-relaxed">
                    {goal.description}
                  </p>
                </div>
              </button>
            )
          })}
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
