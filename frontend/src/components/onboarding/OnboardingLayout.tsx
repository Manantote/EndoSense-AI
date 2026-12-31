import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'

const steps = ['about', 'consent', 'basic', 'menstrual', 'health', 'goals', 'review'] as const

interface OnboardingLayoutProps {
  step: typeof steps[number]
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  isSubmitting?: boolean
  headerBadge?: ReactNode
  children: ReactNode
}

export function OnboardingLayout({
  step,
  onBack,
  onNext,
  nextLabel = 'Next',
  nextDisabled = false,
  isSubmitting = false,
  headerBadge,
  children,
}: OnboardingLayoutProps) {
  const stepIndex = steps.indexOf(step) + 1
  const totalSteps = steps.length
  return (
    <div className="min-h-screen relative overflow-hidden isolate flex items-center justify-center p-4 sm:p-6 md:p-10 bg-gradient-to-br from-[#f4f8f4] via-[#f9faf7] to-[#f1f6f2] dark:from-[#0b1815] dark:via-[#0f1f1b] dark:to-[#0b1815]">
      <div className="ambient" aria-hidden="true" />
      <div className="mx-auto w-full max-w-[880px] rounded-[24px] sm:rounded-[30px] bg-[#fcfbf9]/95 dark:bg-[var(--solid-card)] border border-[#dce7dd] dark:border-[var(--soft-border)] shadow-[0_24px_65px_rgba(23,63,53,0.09)] p-5 sm:p-9 md:p-11 flex flex-col justify-between min-h-[520px] sm:min-h-[545px] relative overflow-hidden">
        {/* Subtle top-right pink accent strokes like reference */}
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="pointer-events-none absolute top-5 right-5 sm:top-7 sm:right-7 w-6 h-6 sm:w-7 sm:h-7 text-[#e5aeb8] opacity-70"
          fill="none"
        >
          <path d="M18 4L14 14M28 11L19 17M32 22L22 22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>

        {/* Top Navigation & Progress */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 mb-5 sm:mb-6 relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-semibold text-[#536e61] hover:text-[#173f35] dark:text-[var(--muted-text)] dark:hover:text-[var(--ink)] transition-colors min-h-[40px] py-1.5 px-2 -ml-2 rounded-xl hover:bg-[#e6efe8]/60 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {/* Progress Dots */}
          <div className="flex items-center shrink-0" role="progressbar" aria-label="Onboarding" aria-valuemin={1} aria-valuemax={totalSteps} aria-valuenow={stepIndex} aria-valuetext={`Step ${stepIndex} of ${totalSteps}`}>
            {Array.from({ length: totalSteps }).map((_, idx) => {
              const current = idx + 1
              const isCompleted = current < stepIndex
              const isActive = current === stepIndex
              return (
                <div key={current} className="flex items-center">
                  <span
                    className={`block rounded-full transition-all duration-300 ${
                      isActive
                        ? 'w-2.5 h-2.5 sm:w-3 sm:h-3 bg-[#173f35] ring-4 ring-[#a8d8c0]/55 dark:bg-[var(--jade)]'
                        : isCompleted
                          ? 'w-2 h-2 sm:w-2.5 sm:h-2.5 bg-[#357a64]'
                          : 'w-2 h-2 sm:w-2.5 sm:h-2.5 bg-[#d3e0d5]'
                    }`}
                  />
                  {idx < totalSteps - 1 && (
                    <span
                      className={`w-4 sm:w-9 md:w-10 h-[2px] rounded-full transition-colors ${
                        isCompleted ? 'bg-[#357a64]' : 'bg-[#dce7dd]'
                      }`}
                    />
                  )}
                </div>
              )
            })}
          </div>

          <div className="w-9 sm:w-11 flex justify-end shrink-0">{headerBadge ?? null}</div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col justify-center relative z-10">{children}</div>

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 mt-6 sm:mt-8 pt-4 sm:pt-5 border-t border-[#e3ece4] dark:border-[var(--soft-border)] relative z-10">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl border border-[#d6e3d8] bg-white dark:bg-[var(--surface)] text-[#252b28] dark:text-[var(--ink)] text-sm font-semibold hover:bg-[#eff5f0] transition-all shadow-[0_2px_8px_rgba(23,63,53,0.04)]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {onNext && (
            <button
              type="button"
              onClick={onNext}
              disabled={nextDisabled || isSubmitting}
              className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-6 sm:px-7 py-2.5 rounded-xl bg-[#173f35] text-white text-sm font-semibold hover:bg-[#1e5043] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_8px_20px_rgba(23,63,53,0.18)]"
            >
              <span>{isSubmitting ? 'Submitting...' : nextLabel}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
