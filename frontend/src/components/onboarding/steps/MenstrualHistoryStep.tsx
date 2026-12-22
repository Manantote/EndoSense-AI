import { ChevronDown, Droplet } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { FlowLevel, OnboardingData, RegularityOption } from '@/types/onboarding'

interface MenstrualHistoryStepProps {
  data: OnboardingData
  errors: Partial<Record<keyof OnboardingData, string>>
  onChange: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void
  onBack: () => void
  onNext: () => void
}

const flowOptions: FlowLevel[] = ['Light', 'Moderate', 'Heavy']

const fieldClass =
  'w-full h-11 px-4 rounded-xl border border-[#d7e4d9] bg-white dark:bg-[var(--surface)] text-sm text-[#252b28] dark:text-[var(--ink)] placeholder:text-[#869b8e] shadow-[0_2px_6px_rgba(23,63,53,0.03)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50 transition-all'

export function MenstrualHistoryStep({
  data,
  errors,
  onChange,
  onBack,
  onNext,
}: MenstrualHistoryStepProps) {
  return (
    <OnboardingLayout
      stepIndex={3}
      totalSteps={7}
      onBack={onBack}
      onNext={onNext}
      headerBadge={
        <div className="w-10 h-10 rounded-full bg-[#f8e6ea] border border-[#f0cfd6] text-[#d07a8a] grid place-items-center shadow-sm">
          <Droplet className="w-4 h-4 fill-current" />
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            Tell us about your menstrual history
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-1.5">
            This helps us understand your cycle better.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Age at first period */}
          <div className="space-y-1.5">
            <label htmlFor="first-period-age" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Age at first period <span className="text-[#b77382]">*</span>
            </label>
            <input
              id="first-period-age"
              type="number"
              min={7}
              max={25}
              placeholder="e.g. 12"
              value={data.firstPeriodAge}
              onChange={e => onChange('firstPeriodAge', e.target.value)}
              className={fieldClass}
            />
            {errors.firstPeriodAge && (
              <p className="text-xs text-[var(--destructive)]">{errors.firstPeriodAge}</p>
            )}
          </div>

          {/* Last period start date */}
          <div className="space-y-1.5">
            <label htmlFor="last-period-date" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              When did your last period start? <span className="text-[#b77382]">*</span>
            </label>
            <input
              id="last-period-date"
              type="date"
              value={data.lastPeriodDate}
              onChange={e => onChange('lastPeriodDate', e.target.value)}
              className={fieldClass}
            />
            {errors.lastPeriodDate && (
              <p className="text-xs text-[var(--destructive)]">{errors.lastPeriodDate}</p>
            )}
          </div>

          {/* Period duration */}
          <div className="space-y-1.5">
            <label htmlFor="period-duration" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              How long does your period last? <span className="text-[#b77382]">*</span>
            </label>
            <div className="relative">
              <select
                id="period-duration"
                value={data.periodDurationDays}
                onChange={e => onChange('periodDurationDays', e.target.value)}
                className={`${fieldClass} appearance-none pr-10 cursor-pointer`}
              >
                <option value="">e.g. 5 days</option>
                <option value="1-2 days">1–2 days</option>
                <option value="3-4 days">3–4 days</option>
                <option value="5 days">5 days</option>
                <option value="6-7 days">6–7 days</option>
                <option value="8+ days">8+ days</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.periodDurationDays && (
              <p className="text-xs text-[var(--destructive)]">{errors.periodDurationDays}</p>
            )}
          </div>

          {/* Cycle regularity */}
          <div className="space-y-1.5">
            <label htmlFor="periods-regular" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Are your periods regular? <span className="text-[#b77382]">*</span>
            </label>
            <div className="relative">
              <select
                id="periods-regular"
                value={data.periodsRegular}
                onChange={e => onChange('periodsRegular', e.target.value as RegularityOption)}
                className={`${fieldClass} appearance-none pr-10 cursor-pointer`}
              >
                <option value="">Select regularity</option>
                <option value="Yes">Yes (Regular)</option>
                <option value="No">No (Irregular)</option>
                <option value="Sometimes">Sometimes (Varies)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.periodsRegular && (
              <p className="text-xs text-[var(--destructive)]">{errors.periodsRegular}</p>
            )}
          </div>
        </div>

        {/* Conditional: Usual cycle length */}
        {(data.periodsRegular === 'Yes' || data.periodsRegular === 'Sometimes') && (
          <div className="space-y-1.5 max-w-xs">
            <label htmlFor="cycle-length" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Usual cycle length (days)
            </label>
            <input
              id="cycle-length"
              type="number"
              min={15}
              max={90}
              placeholder="e.g. 28"
              value={data.cycleLengthDays}
              onChange={e => onChange('cycleLengthDays', e.target.value)}
              className="w-full h-10 px-4 rounded-xl border border-[#d7e4d9] bg-white dark:bg-[var(--surface)] text-sm text-[#252b28] dark:text-[var(--ink)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50"
            />
          </div>
        )}

        {/* Flow selector */}
        <div className="space-y-2 pt-1">
          <span className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
            How would you describe your flow?
          </span>
          <div className="flex flex-wrap gap-2.5" role="group" aria-label="Menstrual flow">
            {flowOptions.map(option => {
              const selected = data.flowLevel === option
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange('flowLevel', selected ? '' : option)}
                  className={`min-h-[42px] px-5 sm:px-6 py-2 rounded-full text-xs font-semibold border transition-all ${
                    selected
                      ? 'bg-[#173f35] text-white border-[#173f35] shadow-[0_4px_12px_rgba(23,63,53,0.18)]'
                      : 'bg-white dark:bg-[var(--surface)] text-[#252b28] dark:text-[var(--ink)] border-[#d7e4d9] hover:bg-[#eff5f0]'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </OnboardingLayout>
  )
}
