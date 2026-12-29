import { useEffect, useState } from 'react'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { Activity, CalendarDays, CircleHelp, FileText, HeartPulse, LayoutDashboard, Settings2, Watch, type LucideIcon } from 'lucide-react'

const items: { label: string; icon: LucideIcon; target?: string }[] = [
  { label: 'Overview', icon: LayoutDashboard, target: 'overview' },
  { label: 'My cycle', icon: CalendarDays, target: 'cycle' },
  { label: 'Symptoms', icon: Activity, target: 'symptoms' },
  { label: 'Wearables', icon: Watch, target: 'metrics' },
  { label: 'Health reports', icon: FileText, target: 'reports' },
  { label: 'My profile', icon: Settings2 },
]

export function Navigation({ onProfile }: { onProfile?: () => void }) {
  const [active, setActive] = useState('overview')
  useEffect(() => {
    const update = () => {
      const targets = items.flatMap(({ target }) => {
        const node = target && document.getElementById(target)
        return node ? [{ target: node.id, top: node.getBoundingClientRect().top }] : []
      }).sort((a, b) => a.top - b.top)
      const bottom = window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight
      setActive((bottom ? targets.at(-1) : targets.filter(item => item.top <= 96).at(-1))?.target ?? 'overview')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(document.body)
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  const go = (target?: string) => {
    if (target) {
      document.getElementById(target)?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }

  return (
    <>
      <aside className="sidebar glass">
        <div className="brand">
          <span className="brand-icon"><HeartPulse size={22} strokeWidth={1.8} /></span>
          <span>endosense<span className="brand-dot">.</span></span>
        </div>
        <div className="sidebar-label">YOUR SPACE</div>
        <nav aria-label="Main navigation">
          {items.map(({ label, icon: Icon, target }) => (
            <button
              className={`nav-item ${target === active ? 'active' : ''}`}
              aria-current={target === active ? 'location' : undefined}
              key={label}
              onClick={target ? () => go(target) : onProfile}
              disabled={!target && !onProfile}
              aria-haspopup={target ? undefined : 'dialog'}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          ))}
          <SignOutButton placement="sidebar" />
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <CircleHelp size={17} />
            <span>A little help, anytime</span>
          </div>
          <p>Private account<br />Protected by Supabase RLS</p>
        </div>
      </aside>
      <nav className="mobile-dock glass" aria-label="Mobile navigation">
        {items.filter(item => item.target).slice(0, 5).map(({ label, icon: Icon, target }) => (
          <button
            key={label}
            onClick={() => go(target)}
            aria-label={label}
            aria-current={target === active ? 'location' : undefined}
            className={target === active ? 'active' : ''}
          >
            <Icon size={21} />
            <span>{label === 'Health reports' ? 'Reports' : label === 'My cycle' ? 'Cycle' : label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
