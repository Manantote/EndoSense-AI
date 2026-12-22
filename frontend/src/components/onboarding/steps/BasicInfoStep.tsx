import { Calendar, Lightbulb, Pencil, Scale, User } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { OnboardingData } from '@/types/onboarding'

interface BasicInfoStepProps {
  data: OnboardingData
  errors: Partial<Record<keyof OnboardingData, string>>
  onChange: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void
  onBack: () => void
  onNext: () => void
}

const inputBaseClass =
  'w-full h-11 px-4 pr-10 rounded-xl border border-[#d7e4d9] bg-white dark:bg-[var(--surface)] text-sm text-[#252b28] dark:text-[var(--ink)] placeholder:text-[#869b8e] shadow-[0_2px_6px_rgba(23,63,53,0.03)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50 transition-all'

export function BasicInfoStep({ data, errors, onChange, onBack, onNext }: BasicInfoStepProps) {
  return (
    <OnboardingLayout stepIndex={2} totalSteps={7} onBack={onBack} onNext={onNext}>
      <div className="space-y-6">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            Let&apos;s start with some basic information
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-2">
            This helps us personalize your experience.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {/* Name (Mandatory) */}
          <div className="space-y-1.5">
            <label htmlFor="onboarding-name" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Name <span className="text-[#b77382]">*</span>
            </label>
            <div className="relative">
              <input
                id="onboarding-name"
                type="text"
                placeholder="e.g. Anaya"
                value={data.fullName}
                onChange={e => onChange('fullName', e.target.value)}
                className={inputBaseClass}
              />
              <User className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.fullName && <p className="text-xs text-[var(--destructive)]">{errors.fullName}</p>}
          </div>

          {/* Age / Date of Birth */}
          <div className="space-y-1.5">
            <label htmlFor="onboarding-age" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Age or Date of Birth <span className="text-[#6d8779] font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <input
                id="onboarding-age"
                type="text"
                placeholder="e.g. 24 or YYYY-MM-DD"
                value={data.ageOrDob}
                onChange={e => onChange('ageOrDob', e.target.value)}
                className={inputBaseClass}
              />
              <Calendar className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.ageOrDob && <p className="text-xs text-[var(--destructive)]">{errors.ageOrDob}</p>}
          </div>

          {/* Height */}
          <div className="space-y-1.5">
            <label htmlFor="onboarding-height" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Height (cm) <span className="text-[#6d8779] font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <input
                id="onboarding-height"
                type="number"
                min={90}
                max={240}
                placeholder="e.g. 160 cm"
                value={data.heightCm}
                onChange={e => onChange('heightCm', e.target.value)}
                className={inputBaseClass}
              />
              <Pencil className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.heightCm && <p className="text-xs text-[var(--destructive)]">{errors.heightCm}</p>}
          </div>

          {/* Weight */}
          <div className="space-y-1.5">
            <label htmlFor="onboarding-weight" className="block text-xs font-semibold text-[#252b28] dark:text-[var(--ink)]">
              Weight (kg) <span className="text-[#6d8779] font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <input
                id="onboarding-weight"
                type="number"
                min={25}
                max={250}
                placeholder="e.g. 55 kg"
                value={data.weightKg}
                onChange={e => onChange('weightKg', e.target.value)}
                className={inputBaseClass}
              />
              <Scale className="w-4 h-4 text-[#6d8779] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {errors.weightKg && <p className="text-xs text-[var(--destructive)]">{errors.weightKg}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#f3f8f4] dark:bg-[var(--surface)] border border-[#dce7dd] text-xs text-[#536e61] dark:text-[var(--muted-text)]">
          <Lightbulb className="w-4 h-4 text-[#357a64] shrink-0" />
          <span>Don&apos;t worry, you can update this anytime in settings.</span>
        </div>
      </div>
    </OnboardingLayout>
  )
}
