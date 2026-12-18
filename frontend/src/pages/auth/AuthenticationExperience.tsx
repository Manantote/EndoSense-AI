import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Eye, EyeOff, Heart, Leaf, LockKeyhole, Mail, Sparkles } from 'lucide-react'
import { useTheme } from '@/providers/theme-context'
import { isSupabaseConfigured, supabase } from '@/services/supabase'
import { gsap } from 'gsap'

type Mode = 'sign-in' | 'sign-up' | 'recovery' | 'verify'
type AuthState = 'idle' | 'switching' | 'submitting' | 'confirming' | 'failed' | 'success'

function BrandMark() {
  return <div className="auth-brand"><span className="auth-brand-icon"><Heart size={18} strokeWidth={2.1}/></span><span>endosense<span className="brand-dot">.</span></span></div>
}

function Ambient() {
  return <div className="auth-ambient" aria-hidden="true"><div className="auth-glow glow-a"/><div className="auth-glow glow-b"/><div className="auth-orb orb-a"/><div className="auth-orb orb-b"/><div className="auth-orb orb-c"/><svg className="auth-botanical" viewBox="0 0 280 390" fill="none"><path d="M120 400C143 326 148 265 128 207C111 158 113 94 159 22"/><path d="M134 247C84 226 48 190 29 138C81 143 119 180 134 247ZM132 185C181 160 207 118 201 65C153 82 127 126 132 185ZM144 314C195 294 224 254 224 207C177 215 147 255 144 314Z"/></svg></div>
}

export function AuthenticationExperience() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const { preference, setPreference } = useTheme()
  const mode: Mode = location.pathname.endsWith('sign-up') ? 'sign-up' : location.pathname.endsWith('recovery') ? 'recovery' : location.pathname.endsWith('verify') ? 'verify' : 'sign-in'
  const [state, setState] = useState<AuthState>('idle')
  const [previewEnabled, setPreviewEnabled] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [previewResult, setPreviewResult] = useState<'success'|'failure'>('success')
  const [notice, setNotice] = useState('')
  const [intro, setIntro] = useState(() => !prefersReducedMotion && !sessionStorage.getItem('endosense-intro-seen'))
  const [waveActive, setWaveActive] = useState(false)
  const [concealed, setConcealed] = useState(false)
  const [demoNext, setDemoNext] = useState(false)
  const [previewName, setPreviewName] = useState('friend')
  const [authenticatedSuccess, setAuthenticatedSuccess] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const submissionLock = useRef(false)
  const passwordRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const frontRef = useRef<HTMLElement>(null)
  const waveRef = useRef<SVGPathElement>(null)
  const flipRef = useRef<HTMLDivElement>(null)
  const demoNextRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)
  const waveSideRef = useRef<'left'|'right'>('left')
  const success = state === 'success'
  const switching = state === 'switching'

  useLayoutEffect(() => {
    if (!shellRef.current) return
    const context = gsap.context(() => {
      if (!intro || prefersReducedMotion) return
      gsap.fromTo('.auth-flip-inner',
        { y: 22, rotateX: 3, scale: .985, opacity: 0 },
        { y: 0, rotateX: 0, scale: 1, opacity: 1, duration: 1.02, delay: .16, ease: 'power3.out', clearProps: 'all' },
      )
    }, shellRef)
    return () => { timelineRef.current?.kill(); context.revert() }
  }, [intro, prefersReducedMotion])

  useEffect(() => {
    if (!success || !flipRef.current) return
    flipRef.current.removeAttribute('data-flipped')
    if (prefersReducedMotion) { gsap.set(flipRef.current, { rotateY: 180 }); return }
    const context = gsap.context(() => {
      gsap.to(flipRef.current, { rotateY: 180, duration: 0.86, ease: 'power3.inOut', transformOrigin: '50% 50%', onComplete: () => flipRef.current?.setAttribute('data-flipped', 'true') })
    }, shellRef)
    return () => context.revert()
  }, [success, prefersReducedMotion])

  useEffect(() => {
    if (!intro) return
    const timer = window.setTimeout(() => { setIntro(false); sessionStorage.setItem('endosense-intro-seen', '1') }, 1350)
    return () => window.clearTimeout(timer)
  }, [intro])

  useEffect(() => {
    if (!demoNext) return
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = demoNextRef.current
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [])
    focusable()[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setDemoNext(false); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      returnFocus?.focus()
    }
  }, [demoNext])

  useEffect(() => {
    if (!resendCooldown) return
    const timer = window.setTimeout(() => setResendCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  function switchMode(next: Mode) {
    if (state === 'submitting' || switching || success || waveActive || timelineRef.current?.isActive()) return
    setState('switching')
    passwordRef.current?.blur()
    formRef.current?.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input => { input.value = '' })
    setNotice('')
    setShowPassword(false)
    if (prefersReducedMotion) { navigate(`/auth/${next}`); setState('idle'); focusActiveField(); return }
    setWaveMode(next)
  }

  function focusActiveField() {
    window.requestAnimationFrame(() => shellRef.current?.querySelector<HTMLElement>('.auth-form-panel input:not([type=hidden])')?.focus({ preventScroll: true }))
  }

  function clearPasswordFields() {
    formRef.current?.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input => { input.value = '' })
    setShowPassword(false)
  }

  function setWaveMode(next: Mode) {
    const path = waveRef.current
    if (!path) { navigate(`/auth/${next}`); setState('idle'); focusActiveField(); return }
    const fromSide = mode === 'sign-up' ? 'right' : 'left'
    const toSide = next === 'sign-up' ? 'right' : 'left'
    const mobile = window.matchMedia('(max-width: 760px)').matches
    const shellHeight = shellRef.current?.querySelector('.auth-face-front')?.getBoundingClientRect().height || 700
    const artHeight = shellRef.current?.querySelector('.auth-art')?.getBoundingClientRect().height || 180
    const mobileRest = Math.max(140, Math.min(340, 700 * artHeight / shellHeight))
    const proxy = { edge: mobile ? mobileRest : 500 }
    const draw = () => {
      const edge = proxy.edge
      const w = mobile ? 76 : 62
      const crest = Math.sin(performance.now() / 92) * (mobile ? 10 : 14)
      if (mobile) {
        path.setAttribute('d', `M0 0 H1000 V${edge} C760 ${edge-w} 640 ${edge+w+crest} 500 ${edge} C350 ${edge-w-crest} 180 ${edge+w} 0 ${edge} Z`)
        return
      }
      const edgePath = `C ${edge-w} 150 ${edge+w+crest} 258 ${edge} 350 C ${edge-w-crest} 444 ${edge+w} 548 ${edge} 700`
      const d = waveSideRef.current === 'left'
        ? `M0 0 H${edge} ${edgePath} L0 700 Z`
        : `M1000 0 H${edge} ${edgePath} L1000 700 Z`
      path.setAttribute('d', d)
    }
    waveSideRef.current = fromSide
    proxy.edge = mobile ? mobileRest : 500
    draw()
    setWaveActive(true)
    setConcealed(false)
    const tl = gsap.timeline({ onComplete: () => { gsap.set(flipRef.current, { clearProps: 'height,overflow' }); setWaveActive(false); setConcealed(false); setState('idle'); focusActiveField() } })
    timelineRef.current?.kill()
    timelineRef.current = tl
    tl.to(proxy, { edge: mobile ? 760 : fromSide === 'left' ? 1110 : -110, duration: 0.43, ease: 'power2.in', onUpdate: draw })
      .call(() => {
        const currentHeight = frontRef.current?.getBoundingClientRect().height
        if (currentHeight) gsap.set(flipRef.current, { height: currentHeight, overflow: 'hidden' })
        setConcealed(true)
        waveSideRef.current = toSide
        proxy.edge = mobile ? 760 : toSide === 'left' ? 1110 : -110
        draw()
        navigate(`/auth/${next}`)
      })
      .to(flipRef.current, { height: () => frontRef.current?.getBoundingClientRect().height || 610, duration: 0.58, ease: 'power3.out', clearProps: 'height,overflow' }, '+=0.02')
      .to(proxy, { edge: mobile ? mobileRest : 500, duration: 0.58, ease: 'power3.out', onUpdate: draw }, '<')
      .call(() => { setConcealed(false) })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionLock.current || state === 'submitting' || state === 'confirming') return
    setNotice('')
    const form = event.currentTarget
    if (!form.reportValidity()) return
    if (!isSupabaseConfigured || !supabase) { setState('failed'); setNotice('Authentication is unavailable because Supabase is not configured correctly.'); return }

    const email = (form.elements.namedItem('email') as HTMLInputElement | null)?.value.trim()
    const password = (form.elements.namedItem('password') as HTMLInputElement | null)?.value
    const preferredName = (form.elements.namedItem('name') as HTMLInputElement | null)?.value.trim()
    const confirmPassword = (form.elements.namedItem('confirmPassword') as HTMLInputElement | null)?.value
    if (!email) { setState('failed'); setNotice('Enter a valid email address.'); return }
    if (mode === 'sign-up' && !preferredName) { setState('failed'); setNotice('Enter your preferred name.'); return }
    if ((mode === 'sign-in' || mode === 'sign-up') && !password) { setState('failed'); setNotice('Enter your password.'); return }
    if (mode === 'sign-up' && password !== confirmPassword) { setState('failed'); setNotice('The passwords do not match.'); return }

    if (import.meta.env.DEV && previewEnabled) {
      await playFictionalPreview(previewResult, preferredName || previewName)
      return
    }

    submissionLock.current = true
    setState('submitting')
    try {
      if (mode === 'sign-in') {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: password! })
        if (error) throw error
        if (!data.session || !data.user) throw new Error('Authentication did not return a valid session.')
        clearPasswordFields()
        setAuthenticatedSuccess(true)
        setPreviewName(typeof data.user.user_metadata?.preferred_name === 'string' ? data.user.user_metadata.preferred_name : 'friend')
        setState('confirming')
        await new Promise(resolve => window.setTimeout(resolve, 380))
        setState('success')
        return
      }

      if (mode === 'sign-up') {
        const emailRedirectTo = new URL('/auth/callback', window.location.origin).toString()
        const { data, error } = await supabase.auth.signUp({
          email,
          password: password!,
          options: { data: { preferred_name: preferredName }, emailRedirectTo },
        })
        if (error) throw error
        if (data.session && data.user) {
          clearPasswordFields()
          setAuthenticatedSuccess(true)
          setPreviewName(preferredName || 'friend')
          setState('confirming')
          await new Promise(resolve => window.setTimeout(resolve, 380))
          setState('success')
          return
        }
        clearPasswordFields()
        setAuthenticatedSuccess(false)
        navigate('/auth/verify', { replace: true })
        setState('idle')
        setNotice('If the address can be registered, a confirmation email will arrive shortly. Confirm it before signing in.')
        return
      }

      if (mode === 'recovery') {
        const redirectTo = new URL('/auth/reset-password', window.location.origin).toString()
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
        if (error) throw error
        setState('idle')
        setNotice('If an account matches that address, a password reset email will arrive shortly.')
        return
      }

      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: new URL('/auth/callback', window.location.origin).toString() },
      })
      if (error) throw error
      setState('idle')
      setResendCooldown(30)
      setNotice('If a confirmation is pending for that address, a new email will arrive shortly.')
    } catch (error) {
      setAuthenticatedSuccess(false)
      setState('failed')
      setNotice(getAuthErrorMessage(error))
      form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input => { input.value = '' })
      setShowPassword(false)
    } finally {
      submissionLock.current = false
    }
  }

  function getAuthErrorMessage(error: unknown) {
    const detail = error && typeof error === 'object' ? error as { code?: string; status?: number; message?: string } : {}
    const code = detail.code?.toLowerCase() ?? ''
    if (!navigator.onLine || error instanceof TypeError || detail.message?.toLowerCase().includes('fetch')) return 'Connection problem. Check your internet connection and try again.'
    if (detail.status === 429 || /rate|too_many_requests|over_email_send/.test(code)) return 'Too many attempts. Wait a little and try again.'
    if (code === 'email_not_confirmed') return 'Confirm your email using the latest link, then sign in.'
    if (code === 'invalid_credentials' || code === 'invalid_login_credentials' || detail.message?.toLowerCase().includes('invalid login credentials')) return 'Email or password is incorrect.'
    if (mode === 'recovery' || mode === 'verify') return 'We could not complete that request. Check the address and try again shortly.'
    if (mode === 'sign-up') return 'We could not create the account. Check the details or try signing in.'
    return 'We could not sign you in. Check your details and try again.'
  }

  async function playFictionalPreview(outcome: 'success' | 'failure', name = previewName) {
    if (!import.meta.env.DEV || state === 'submitting' || state === 'confirming') return
    setAuthenticatedSuccess(false)
    setNotice('')
    setPreviewName(name)
    setState('submitting')
    // Deterministic, explicitly labeled preview. It never creates a session or grants route access.
    await new Promise(resolve => window.setTimeout(resolve, 850))
    if (outcome === 'failure') { setState('failed'); setNotice('Preview: sign-in failed. Check your details and try again.'); return }
    setState('confirming')
    // Keep the static success status perceivable under reduced motion as well.
    await new Promise(resolve => window.setTimeout(resolve, 380))
    setState('success')
  }

  const title = mode === 'sign-in' ? 'Welcome back.' : mode === 'sign-up' ? 'Create your account.' : mode === 'recovery' ? 'Reset your password.' : 'Verify your email.'
  const subtitle = mode === 'sign-in' ? 'Sign in to your EndoSense account.' : mode === 'sign-up' ? 'A private space to understand your health.' : mode === 'recovery' ? 'We’ll send a reset link if an account exists.' : 'Resend verification after account setup is connected.'

  return <main className={`auth-page ${intro ? 'intro-playing' : ''}`} data-auth-state={state}>
    <Ambient />
    <header className="auth-topbar"><BrandMark/><label className="auth-theme"><span className="sr-only">Theme</span><select aria-label="Theme preference" value={preference} onChange={e => setPreference(e.target.value as 'light'|'dark'|'system')}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></header>
    {import.meta.env.DEV&&<details className="preview-tools auth-preview-tools"><summary>Development animation preview</summary><div><label><input type="checkbox" checked={previewEnabled} onChange={e=>setPreviewEnabled(e.target.checked)}/> Enable fictional preview only</label><label>Outcome <select value={previewResult} onChange={e=>setPreviewResult(e.target.value as 'success'|'failure')}><option value="success">Success animation</option><option value="failure">Failure state</option></select></label><label>Fictional welcome name <input value={previewName} maxLength={32} onChange={e=>setPreviewName(e.target.value.trimStart())}/></label><button type="button" className="auth-secondary preview-run" onClick={()=>void playFictionalPreview('success')}>Play success sequence</button></div><small>Fictional only. Creates no account, session, or patient-route access.</small></details>}
    <div className="auth-perspective" ref={shellRef}>
      <div className={`auth-flip-inner ${success ? 'is-flipped' : ''}`} ref={flipRef}>
        <section ref={frontRef} className={`auth-shell glass auth-face auth-face-front ${mode === 'sign-up' ? 'signup-mode' : ''} ${switching ? 'wave-switching' : ''}`} aria-label="EndoSense account access" aria-hidden={success} inert={success}>
          <div className="auth-art"><div className="art-copy"><span className="auth-kicker"><Sparkles size={14}/> YOUR HEALTH, YOUR PACE</span><h1>A little more in tune.</h1><p>Make space for patterns, questions and care that starts with you.</p></div><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="auth-leaf-badge"><Leaf size={25}/></div><div className="art-caption"><span className="caption-line"/> Care begins with listening</div></div>
          <div className="auth-form-panel" aria-hidden={concealed} inert={concealed}>
            <div className="form-heading"><h2>{title}</h2><p>{subtitle}</p></div>
            <AnimatePresence mode="wait"><motion.form ref={formRef} key={mode} className="auth-form" onSubmit={submit} initial={prefersReducedMotion?false:{opacity:0,x:mode==='sign-up'?18:-18}} animate={{opacity:1,x:0}} exit={{opacity:0}} transition={{duration:prefersReducedMotion?.01:.24,ease:[.22,.8,.24,1]}}>
              {mode==='sign-up'&&<label className="auth-field"><span>Preferred name</span><span className="field-control"><input name="name" autoComplete="name" placeholder="Your name" required/><Leaf size={16}/></span></label>}
              <label className="auth-field"><span>Email address</span><span className="field-control"><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/><Mail size={16}/></span></label>
              {(mode==='sign-in'||mode==='sign-up')&&<label className="auth-field"><span>Password</span><span className="field-control"><input ref={passwordRef} name="password" type={showPassword?'text':'password'} autoComplete={mode==='sign-in'?'current-password':'new-password'} minLength={8} placeholder="At least 8 characters" required/><button className="password-toggle" type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>}
              {mode==='sign-up'&&<><label className="auth-field"><span>Confirm password</span><span className="field-control"><input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required onChange={e=>{const p=(e.currentTarget.form?.elements.namedItem('password') as HTMLInputElement)?.value;e.currentTarget.setCustomValidity(e.currentTarget.value===p?'':'Passwords must match')}}/><LockKeyhole size={16}/></span></label><label className="consent-check"><input type="checkbox" required/><span>I agree to the privacy terms. Research participation is optional and separate.</span></label></>}
              {mode==='sign-in'&&<div className="auth-inline"><span>Secure sign-in</span><Link to="/auth/recovery">Forgot password?</Link></div>}
              <button className={`auth-submit ${state==='submitting'?'is-loading':''} ${state==='confirming'?'has-success':''}`} type="submit" disabled={state==='submitting'||state==='confirming'||(mode==='verify'&&resendCooldown>0)} aria-live="polite"><span className="submit-label">{state==='submitting'||state==='confirming'?'':mode==='sign-in'?'Sign in':mode==='sign-up'?'Create account':mode==='verify'?(resendCooldown?`Resend in ${resendCooldown}s`:'Resend verification email'):'Send reset link'}</span><span className="submit-spinner" aria-hidden="true"/><svg className="submit-check" viewBox="0 0 32 32" aria-hidden="true"><path d="m7 17 6 6L26 9"/></svg><span className="sr-only">{state==='submitting'?'Working':state==='confirming'?'Confirmed':''}</span></button>
              <div className="auth-switch">{mode==='sign-in'?<>New to EndoSense? <button type="button" onClick={()=>switchMode('sign-up')}>Create account</button></>:mode==='sign-up'?<>Already have an account? <button type="button" onClick={()=>switchMode('sign-in')}>Sign in</button></>:<>Remembered it? <button type="button" onClick={()=>switchMode('sign-in')}>Return to sign in</button></>}</div>
              {notice&&<p className="auth-notice" role="alert">{notice}</p>}
            </motion.form></AnimatePresence>
            <p className="auth-privacy">{isSupabaseConfigured ? 'Your account request is sent securely to Supabase.' : 'Authentication is not configured. No account or email was changed.'}</p>
          </div>
          <svg className={`auth-liquid ${waveActive?'is-active':''}`} viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="liquid-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#143d31"/><stop offset=".54" stopColor="#24644a"/><stop offset="1" stopColor="#43815d"/></linearGradient></defs><path ref={waveRef}/></svg>
        </section>
        <section className="auth-shell glass auth-face auth-face-back" aria-label="Authentication welcome" aria-hidden={!success} inert={!success}>
          <div className="welcome-scene"><div className="welcome-ring"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="m13 24 7 7 15-16"/></svg></div><span className="auth-kicker">{authenticatedSuccess ? 'SIGNED IN' : 'PREVIEW SUCCESS'}</span><h1>Welcome, {previewName}.</h1><p>{authenticatedSuccess ? 'Your session is confirmed.' : 'This is a fictional animation preview. No session was created.'}</p><div className="welcome-particles" aria-hidden="true"><i/><i/><i/><i/><i/></div><button className="auth-submit welcome-continue" onClick={()=>authenticatedSuccess ? navigate('/onboarding', { replace: true }) : setDemoNext(true)}>{authenticatedSuccess ? 'Continue to secure setup' : 'Preview next screen'}</button>{!authenticatedSuccess&&import.meta.env.DEV&&<button className="auth-secondary" onClick={()=>void playFictionalPreview('success')}>Replay success preview</button>}<button className="auth-secondary" onClick={()=>{setState('idle');setAuthenticatedSuccess(false);setNotice('');setShowPassword(false)}}>Return to sign in</button></div>
          <div className="welcome-illustration" aria-hidden="true"><div className="illus-orbit"/><div className="illus-leaf leaf-a"/><div className="illus-leaf leaf-b"/><div className="illus-leaf leaf-c"/><div className="illus-center"><Heart size={34}/></div></div>
        </section>
      </div>
    </div>
    <footer className="auth-footer"><span>EndoSense AI</span><Link to="/auth/verify">Email verification</Link></footer>
    {demoNext&&<div ref={demoNextRef} className="demo-next" role="dialog" aria-modal="true" aria-label="Fictional next screen"><span className="auth-kicker">DEVELOPMENT PREVIEW · FICTIONAL DATA</span><h2>Your space is ready to explore.</h2><p>This preview does not open patient records or the dashboard.</p><div className="demo-next-card glass"><span>Today’s check-in</span><strong>How are you feeling?</strong></div><button className="auth-secondary" onClick={()=>setDemoNext(false)}>Back to welcome</button></div>}
    {intro&&!prefersReducedMotion&&<motion.div className="brand-intro" initial={{opacity:1}} animate={{opacity:0}} transition={{duration:.35,delay:1}} aria-hidden="true"><motion.div className="intro-heart" initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:.65}}><Heart size={42}/></motion.div><motion.span initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:.42,duration:.4}}>endosense<span>.</span></motion.span></motion.div>}
  </main>
}
