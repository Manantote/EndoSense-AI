import { Activity, CalendarDays, CircleHelp, FileText, HeartPulse, LayoutDashboard, LogOut, Settings2, Watch, type LucideIcon } from 'lucide-react'

const items: { label: string; icon: LucideIcon; target?: string }[] = [
  { label: 'Overview', icon: LayoutDashboard, target: 'overview' },
  { label: 'My cycle', icon: CalendarDays, target: 'cycle' },
  { label: 'Symptoms', icon: Activity, target: 'symptoms' },
  { label: 'Wearables', icon: Watch, target: 'metrics' },
  { label: 'Health reports', icon: FileText, target: 'reports' },
  { label: 'Settings', icon: Settings2 },
]

export function Navigation({ onSignOut }: { onSignOut?: () => void }) {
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
              className={`nav-item ${label === 'Overview' ? 'active' : ''}`}
              aria-current={label === 'Overview' ? 'page' : undefined}
              key={label}
              onClick={() => go(target)}
              title={target ? undefined : 'Coming soon'}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {!target && <small>Soon</small>}
            </button>
          ))}
          {onSignOut && (
            <button className="nav-item" type="button" onClick={onSignOut}>
              <LogOut size={18} strokeWidth={1.8} />
              <span>Sign out</span>
            </button>
          )}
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
            className={label === 'Overview' ? 'active' : ''}
          >
            <Icon size={21} />
            <span>{label === 'Health reports' ? 'Reports' : label === 'My cycle' ? 'Cycle' : label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
