import { Activity, CalendarDays, ChevronLeft, ChevronRight, HeartPulse, ShieldCheck } from 'lucide-react'
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout'

interface AboutStepProps {
  onBack: () => void
  onNext: () => void
}

const features = [
  {
    icon: CalendarDays,
    title: 'Track your cycles & symptoms',
    iconBg: 'bg-[#e3f0e6] text-[#173f35]',
  },
  {
    icon: Activity,
    title: 'Get personalized health insights',
    iconBg: 'bg-[#e5f1eb] text-[#357a64]',
  },
  {
    icon: ShieldCheck,
    title: 'Know when to consult a doctor',
    iconBg: 'bg-[#f5e4e7] text-[#b77382]',
  },
]

const weekHeaders = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const sampleDays = Array.from({ length: 21 }, (_, idx) => idx + 1)

function CalendarPreview() {
  return (
    <div className="relative flex items-center justify-center py-4 px-2">
      {/* Soft sage organic backdrop */}
      <div
        aria-hidden="true"
        className="absolute w-72 h-72 rounded-[48%_52%_45%_55%/52%_46%_54%_48%] bg-[#e8f2ea]/85 dark:bg-[#193d31]/40 -z-10"
      />

      {/* Top-left pink accent strokes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        className="absolute -top-1 left-2 sm:left-4 w-7 h-7 text-[#e5aeb8]"
        fill="none"
      >
        <path d="M12 22L6 14M22 18L20 7" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      </svg>

      {/* Left botanical sprig + blossom */}
      <svg
        aria-hidden="true"
        viewBox="0 0 90 140"
        className="absolute -left-3 sm:-left-1 bottom-4 w-16 h-24 pointer-events-none"
        fill="none"
      >
        <path d="M58 134C50 96 48 64 56 26" stroke="#4d7f6a" strokeWidth="2" strokeLinecap="round" />
        <path d="M53 84C36 82 24 68 24 52C40 54 50 66 53 84Z" fill="#9bc2a8" stroke="#4d7f6a" strokeWidth="1.2" />
        <path d="M51 112C34 114 18 102 14 86C30 86 44 96 51 112Z" fill="#8bb79b" stroke="#4d7f6a" strokeWidth="1.2" />
        <path d="M54 44C46 32 48 16 58 6C66 18 66 34 54 44Z" fill="#9bc2a8" stroke="#4d7f6a" strokeWidth="1.2" />
        {/* Soft dusty-rose blossom */}
        <circle cx="34" cy="54" r="7" fill="#f3bec7" />
        <circle cx="44" cy="48" r="7" fill="#f5c6ce" />
        <circle cx="47" cy="59" r="7" fill="#f3bec7" />
        <circle cx="37" cy="65" r="7" fill="#f5c6ce" />
        <circle cx="29" cy="60" r="6.5" fill="#f3bec7" />
        <circle cx="38" cy="56" r="4" fill="#8f4c59" />
      </svg>

      {/* Right botanical leaves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 80 120"
        className="absolute -right-2 sm:right-0 bottom-5 w-14 h-20 pointer-events-none"
        fill="none"
      >
        <path d="M22 114C30 86 38 60 54 32" stroke="#4d7f6a" strokeWidth="2" strokeLinecap="round" />
        <path d="M36 74C46 58 62 50 74 52C68 66 52 74 36 74Z" fill="#8eb89d" stroke="#4d7f6a" strokeWidth="1.2" />
        <path d="M28 96C42 84 60 82 72 86C62 98 44 102 28 96Z" fill="#9cc4aa" stroke="#4d7f6a" strokeWidth="1.2" />
        <path d="M44 50C46 34 56 22 68 16C68 32 58 44 44 50Z" fill="#8eb89d" stroke="#4d7f6a" strokeWidth="1.2" />
      </svg>

      {/* Main Calendar Card */}
      <div
        className="w-full max-w-[285px] rounded-[24px] bg-[#fcfaf7] dark:bg-[var(--solid-card)] border border-[#e3ece4] shadow-[0_18px_42px_rgba(23,63,53,0.14)] overflow-hidden relative z-10"
        aria-label="Sample cycle calendar preview"
      >
        {/* Forest-green header */}
        <div className="bg-[#235342] text-white px-5 py-3.5 flex items-center justify-between">
          <ChevronLeft className="w-4 h-4 opacity-85" aria-hidden="true" />
          <span className="font-['Manrope_Variable',Manrope,sans-serif] text-base font-bold tracking-tight">
            December
          </span>
          <ChevronRight className="w-4 h-4 opacity-85" aria-hidden="true" />
        </div>

        {/* Date grid */}
        <div className="px-5 pt-4 pb-3">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6a7f74] mb-2">
            {weekHeaders.map((day, i) => (
              <span key={i}>{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1.5 gap-x-1 text-center text-xs font-medium text-[#252b28] dark:text-[var(--ink)]">
            {sampleDays.map(day => {
              const isHighlighted = day === 15
              return (
                <div key={day} className="flex items-center justify-center">
                  <span
                    className={`w-7 h-7 rounded-full grid place-items-center ${
                      isHighlighted
                        ? 'bg-[#d58997] text-white font-bold shadow-sm'
                        : ''
                    }`}
                  >
                    {day}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Bottom Health Today section */}
        <div className="mx-5 border-t border-[#dbe6dd] pt-3.5 pb-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#faedf0] text-[#d58997] grid place-items-center shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <div className="font-['Manrope_Variable',Manrope,sans-serif] text-[13px] font-extrabold text-[#173f35] dark:text-[var(--ink)] leading-tight">
              Your Health Today
            </div>
            <div className="text-[11px] text-[#6a7f74] mt-0.5">
              No major concerns
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function AboutStep({ onBack, onNext }: AboutStepProps) {
  return (
    <OnboardingLayout stepIndex={1} onBack={onBack} onNext={onNext}>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Left: Copy + 3 Feature Cards */}
        <div className="md:col-span-6 space-y-5">
          <div>
            <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-tight">
              About EndoSense
            </h1>
            <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] mt-2.5 leading-relaxed">
              EndoSense helps you track your menstrual cycle, monitor symptoms, and get insights
              about your reproductive health — all in one place.
            </p>
          </div>

          <div className="space-y-3">
            {features.map(feature => {
              const Icon = feature.icon
              return (
                <div
                  key={feature.title}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-[#dce7dd] bg-white/90 dark:bg-[var(--surface)] shadow-[0_6px_18px_rgba(23,63,53,0.045)] transition-transform hover:-translate-y-0.5"
                >
                  <div className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${feature.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-[#252b28] dark:text-[var(--ink)]">
                    {feature.title}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: Recreated Calendar Preview Component */}
        <div className="md:col-span-6 flex justify-center">
          <CalendarPreview />
        </div>
      </div>
    </OnboardingLayout>
  )
}
