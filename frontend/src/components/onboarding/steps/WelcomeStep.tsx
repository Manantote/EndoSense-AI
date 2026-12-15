import { ArrowRight, Heart } from 'lucide-react'
import welcomeWomanImg from '@/assets/welcome-woman.jpg'

interface WelcomeStepProps {
  onGetStarted: () => void
}

export function WelcomeStep({ onGetStarted }: WelcomeStepProps) {
  return (
    <div className="min-h-screen relative overflow-hidden isolate flex items-center justify-center p-4 sm:p-6 md:p-10 bg-gradient-to-br from-[#f4f8f4] via-[#f9faf7] to-[#f1f6f2] dark:from-[#0b1815] dark:via-[#0f1f1b] dark:to-[#0b1815]">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-[880px] rounded-[30px] bg-[#fcfbf9]/95 dark:bg-[var(--solid-card)] border border-[#dce7dd] dark:border-[var(--soft-border)] shadow-[0_24px_65px_rgba(23,63,53,0.09)] overflow-hidden relative min-h-[545px] flex flex-col justify-between p-6 sm:p-9 md:p-11">
        {/* Soft botanical waves & dusty-rose ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 top-6 w-[380px] h-[380px] rounded-full bg-gradient-to-br from-[#f5e3e7]/55 via-[#e5f2e9]/60 to-transparent blur-2xl"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 880 120"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-24 text-[#e3efe6] dark:text-[#193d31]/40"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          <path d="M0 78C160 32 320 96 500 62C660 32 770 68 880 42V120H0V78Z" opacity="0.65" />
          <path d="M0 95C210 58 410 112 640 72C740 54 820 74 880 60V120H0V95Z" opacity="0.9" />
        </svg>

        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#173f35] text-white grid place-items-center shadow-sm">
              <Heart className="w-4 h-4 fill-current" />
            </div>
            <span className="font-['Manrope_Variable',Manrope,sans-serif] text-lg sm:text-xl font-extrabold tracking-tight text-[#173f35] dark:text-[var(--ink)]">
              endosense<span className="text-[#b77382]">.</span>
            </span>
          </div>
          <span className="text-[11px] sm:text-xs font-medium text-[#536e61] dark:text-[var(--muted-text)] flex items-center gap-1.5 bg-white/75 dark:bg-[var(--surface)] px-2.5 sm:px-3 py-1.5 rounded-full border border-[#dce7dd]/70">
            Your Health, Our Care <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#b77382]" />
          </span>
        </div>

        {/* Main Hero */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center my-5 sm:my-6 relative z-10">
          <div className="md:col-span-6 space-y-3 sm:space-y-4 text-center md:text-left">
            <h1 className="font-['Manrope_Variable',Manrope,sans-serif] text-3xl sm:text-[42px] font-extrabold tracking-tight text-[#252b28] dark:text-[var(--ink)] leading-[1.12]">
              Welcome to
              <br />
              EndoSense!
            </h1>
            <p className="text-sm sm:text-base font-bold text-[#173f35] dark:text-[var(--jade)]">
              Track. Understand. Take Charge.
            </p>
            <p className="text-sm text-[#536e61] dark:text-[var(--muted-text)] leading-relaxed max-w-sm mx-auto md:mx-0">
              Your personal women&apos;s health companion for a healthier, happier you.
            </p>
            <div className="pt-2 sm:pt-3">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center justify-center gap-3 min-h-[46px] px-8 py-3.5 rounded-full bg-[#173f35] text-white text-sm font-semibold hover:bg-[#1e5043] transition-all shadow-[0_10px_24px_rgba(23,63,53,0.22)] hover:shadow-[0_12px_28px_rgba(23,63,53,0.28)] hover:-translate-y-0.5 w-full sm:w-auto"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Prominent Woman Illustration from Approved Reference */}
          <div className="md:col-span-6 flex justify-center md:justify-end">
            <div className="relative w-56 h-56 sm:w-72 sm:h-72 md:w-80 md:h-80 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-3 rounded-[42%_58%_54%_46%/48%_44%_56%_52%] bg-gradient-to-br from-[#e9f4ec] via-[#f7ecee] to-[#dceee2] border border-white/80 shadow-[0_16px_40px_rgba(23,63,53,0.08)]"
              />
              <img
                src={welcomeWomanImg}
                alt="Serene woman surrounded by botanical leaves, cycle calendar, and heart wellness icons"
                className="relative z-10 w-[92%] h-[92%] object-contain rounded-[36px] mix-blend-multiply dark:mix-blend-normal drop-shadow-sm"
              />
            </div>
          </div>
        </div>

        <div className="h-2 relative z-10" />
      </div>
    </div>
  )
}
