import { ArrowRight, Check, Heart, Home } from 'lucide-react'

interface CompleteStepProps {
  onGoToDashboard: () => void
}

export function CompleteStep({ onGoToDashboard }: CompleteStepProps) {
  return (
    <div className="min-h-screen relative overflow-hidden isolate flex items-center justify-center p-4 sm:p-6 md:p-10 bg-gradient-to-br from-[#f4f8f4] via-[#f9faf7] to-[#f1f6f2] dark:from-[#0b1815] dark:via-[#0f1f1b] dark:to-[#0b1815]">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-[880px] rounded-[30px] bg-[#fcfbf9]/95 dark:bg-[var(--solid-card)] border border-[#dce7dd] dark:border-[var(--soft-border)] shadow-[0_24px_65px_rgba(23,63,53,0.09)] p-6 sm:p-9 md:p-11 relative overflow-hidden min-h-[440px] flex flex-col justify-between">
        {/* Bottom-left botanical leaves */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 180"
          className="pointer-events-none absolute -left-2 -bottom-2 w-40 h-40 text-[#97bfa7] opacity-55"
          fill="none"
        >
          <path d="M22 178C36 130 50 92 78 48" stroke="#5a8f77" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M52 110C30 98 18 76 22 52C44 62 56 84 52 110Z" fill="currentColor" opacity="0.6" />
          <path d="M62 82C76 62 96 52 118 54C108 76 86 88 62 82Z" fill="currentColor" opacity="0.45" />
          <path d="M38 144C58 128 84 126 106 136C88 154 62 158 38 144Z" fill="currentColor" opacity="0.55" />
        </svg>

        {/* Bottom-right soft dusty-rose ribbon heart */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 160"
          className="pointer-events-none absolute right-0 bottom-0 w-52 h-40 opacity-65"
          fill="none"
        >
          <path
            d="M10 155C65 148 115 128 145 96C165 74 176 48 162 32C150 18 130 28 124 44C118 28 98 18 86 32C72 48 86 78 124 102C158 122 190 132 220 136"
            stroke="#e3a7b4"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Subtle celebration confetti dots */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute top-20 left-1/4 w-2 h-2 rounded-full bg-[#f0b9c4]" />
          <span className="absolute top-28 right-1/4 w-2.5 h-2.5 rounded-sm rotate-12 bg-[#9ec7ae]" />
          <span className="absolute top-16 left-[58%] w-2 h-2 rounded-full bg-[#f4d49c]" />
          <span className="absolute bottom-24 left-[30%] w-2 h-2 rounded-sm -rotate-12 bg-[#b5d6c2]" />
          <span className="absolute bottom-28 right-[32%] w-2 h-2 rounded-full bg-[#e9aeb9]" />
        </div>

        {/* Top Bar */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#173f35] text-white grid place-items-center shadow-sm">
              <Heart className="w-4 h-4 fill-current" />
            </div>
            <span className="font-['Manrope_Variable',Manrope,sans-serif] text-xl font-extrabold tracking-tight text-[#173f35] dark:text-[var(--ink)]">
              endosense<span className="text-[#b77382]">.</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToDashboard}
            aria-label="Go to Dashboard"
            className="w-10 h-10 rounded-xl border border-[#dce7dd] bg-white dark:bg-[var(--surface)] text-[#536e61] hover:text-[#173f35] grid place-items-center shadow-sm transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Center Celebration */}
        <div className="text-center max-w-md mx-auto my-8 space-y-4 relative z-10">
          <div className="w-16 h-16 rounded-full bg-[#cdebd8] text-[#173f35] grid place-items-center mx-auto ring-8 ring-[#e8f5ed] shadow-sm">
            <Check className="w-8 h-8 stroke-[2.5]" />
          </div>
          <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-3xl sm:text-4xl font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)]">
            You&apos;re all set!
          </h1>
          <p className="text-sm sm:text-base font-medium text-[#252b28] dark:text-[var(--ink)]">
            Your health journey with EndoSense begins now.
          </p>
          <p className="text-xs text-[#536e61] dark:text-[var(--muted-text)]">
            Start exploring your dashboard and take your first health check-in.
          </p>
          <div className="pt-3">
            <button
              type="button"
              onClick={onGoToDashboard}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-[#173f35] text-white text-sm font-semibold hover:bg-[#1e5043] transition-all shadow-[0_10px_24px_rgba(23,63,53,0.22)] hover:-translate-y-0.5"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-2 relative z-10" />
      </div>
    </div>
  )
}
