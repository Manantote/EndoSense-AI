import { BriefcaseMedical, ChevronDown, HeartHandshake, Pill, Stethoscope, Users } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'
import type { OnboardingData, YesNo, YesNoPrefer } from '@/types/onboarding'

interface HealthQuestionsStepProps {
  data: OnboardingData
  onChange: <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => void
  onBack: () => void
  onNext: () => void
}

export function HealthQuestionsStep({
  data,
  onChange,
  onBack,
  onNext,
}: HealthQuestionsStepProps) {
  const pillClass = (active: boolean) =>
    `min-h-[40px] sm:min-h-[36px] px-4 sm:px-5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
      active
        ? 'bg-[#173f35] text-white border-[#173f35] shadow-[0_4px_12px_rgba(23,63,53,0.18)]'
        : 'bg-white dark:bg-[var(--surface)] text-[#252b28] dark:text-[var(--ink)] border-[#d7e4d9] hover:bg-[#eff5f0]'
    }`

  return (
    <OnboardingLayout
      stepIndex={4}
      totalSteps={7}
      onBack={onBack}
      onNext={onNext}
      headerBadge={
        <div className="w-10 h-10 rounded-full bg-[#e3f0e6] border border-[#cbe0d0] text-[#173f35] grid place-items-center shadow-sm">
          <BriefcaseMedical className="w-4 h-4" />
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.2]">
            A few health-related questions
          </h1>
          <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-1.5">
            This helps us identify any existing conditions.
          </p>
        </div>

        <div className="space-y-3">
          {/* Question 1: Diagnosed conditions */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#e3f0e6] text-[#173f35] grid place-items-center shrink-0">
                <Stethoscope className="w-4 h-4" />
              </div>
              <p className="text-sm font-medium text-[#252b28] dark:text-[var(--ink)] leading-snug">
                Have you been diagnosed with PCOS, endometriosis, thyroid disorders, or any other condition?
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['Yes', 'No', 'Prefer not to say'] as YesNoPrefer[]).map(opt => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={data.diagnosedConditions === opt}
                  onClick={() => onChange('diagnosedConditions', opt)}
                  className={pillClass(data.diagnosedConditions === opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            {data.diagnosedConditions === 'Yes' && (
              <input
                type="text"
                placeholder="Please specify condition(s) (optional)"
                value={data.diagnosedConditionsDetail}
                onChange={e => onChange('diagnosedConditionsDetail', e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-[#d7e4d9] bg-[#fafcf9] dark:bg-[var(--solid-card)] text-xs text-[#252b28] dark:text-[var(--ink)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50"
              />
            )}
          </div>

          {/* Question 2: Current medications */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#e3f0e6] text-[#173f35] grid place-items-center shrink-0">
                <Pill className="w-4 h-4" />
              </div>
              <p className="text-sm font-medium text-[#252b28] dark:text-[var(--ink)] leading-snug">
                Are you currently taking any medications?
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['Yes', 'No'] as YesNo[]).map(opt => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={data.takingMedications === opt}
                  onClick={() => onChange('takingMedications', opt)}
                  className={pillClass(data.takingMedications === opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            {data.takingMedications === 'Yes' && (
              <input
                type="text"
                placeholder="List medications or supplements (optional)"
                value={data.takingMedicationsDetail}
                onChange={e => onChange('takingMedicationsDetail', e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-[#d7e4d9] bg-[#fafcf9] dark:bg-[var(--solid-card)] text-xs text-[#252b28] dark:text-[var(--ink)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50"
              />
            )}
          </div>

          {/* Question 3 & 4: Family history & Reproductive stage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#e3f0e6] text-[#173f35] grid place-items-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-medium text-[#252b28] dark:text-[var(--ink)] leading-snug">
                  Family history of reproductive conditions?
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['Yes', 'No', 'Prefer not to say'] as YesNoPrefer[]).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={data.familyHistory === opt}
                    onClick={() => onChange('familyHistory', opt)}
                    className={pillClass(data.familyHistory === opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,63,53,0.035)] space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#e3f0e6] text-[#173f35] grid place-items-center shrink-0">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <label htmlFor="reproductive-stage" className="text-xs sm:text-sm font-medium text-[#252b28] dark:text-[var(--ink)] leading-snug">
                  Current reproductive stage <span className="text-[#6d8779] font-normal">(Optional)</span>
                </label>
              </div>
              <div className="relative">
                <select
                  id="reproductive-stage"
                  value={data.reproductiveStage}
                  onChange={e => onChange('reproductiveStage', e.target.value)}
                  className="appearance-none w-full h-10 px-3.5 pr-9 rounded-xl border border-[#d7e4d9] bg-[#fafcf9] dark:bg-[var(--solid-card)] text-xs text-[#252b28] dark:text-[var(--ink)] focus:outline-none focus:border-[#357a64] focus:ring-2 focus:ring-[#a8d8c0]/50 cursor-pointer"
                >
                  <option value="">Select stage</option>
                  <option value="Regular menstruating">Regular menstruating</option>
                  <option value="Trying to conceive">Trying to conceive</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Postpartum">Postpartum</option>
                  <option value="Perimenopause / Menopause">Perimenopause / Menopause</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#6d8779] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </OnboardingLayout>
  )
}
