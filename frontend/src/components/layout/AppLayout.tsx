import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme, type ThemePreference } from '../../context/ThemeContext'
import { useNow } from '../../hooks/useNow'
import { initials, LOCALE } from '../../utils/format'
import { PageSkeleton } from '../ui/Skeleton'
import { ErrorBoundary } from './ErrorBoundary'
import { Icon } from '../ui/Icon'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { SearchBox } from './SearchBox'

interface NavItem {
  to: string
  label: string
  icon: string
  /** For links into an Analytics tab: active when that tab is open. */
  tab?: string
}

// Order follows the Stitch design.
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/activities', label: 'My Activities', icon: 'checklist' },
  { to: '/planner', label: 'Daily Planner', icon: 'calendar_today' },
  { to: '/analytics?tab=plan', label: 'Plan vs Reality', icon: 'compare_arrows', tab: 'plan' },
  { to: '/analytics?tab=patterns', label: 'Behavioral Analytics', icon: 'analytics', tab: 'patterns' },
  { to: '/recommendations', label: 'Smart Recommendations', icon: 'lightbulb' },
  { to: '/focus', label: 'Focus Mode', icon: 'center_focus_strong' },
  { to: '/simulator', label: 'What If Simulator', icon: 'science' },
  { to: '/analytics?tab=trends', label: 'Reports', icon: 'assessment', tab: 'trends' },
]

const itemBase = 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-label-lg transition-colors'
const itemActive = 'bg-primary-container text-white font-semibold shadow-sm'
const itemIdle = 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'

function useIsActive() {
  const { pathname, search } = useLocation()
  const currentTab = new URLSearchParams(search).get('tab') ?? 'plan'
  return (item: NavItem) => {
    if (item.tab) return pathname === '/analytics' && currentTab === item.tab
    return item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
  }
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const isActive = useIsActive()
  return (
    <div className="flex h-full flex-col justify-between py-6">
      <div className="flex min-h-0 flex-1 flex-col">
        <Link to="/" onClick={onNavigate} className="mb-8 flex items-center gap-2.5 px-6">
          <Logo />
          <span className="text-headline-sm tracking-tight text-on-surface">WhereIsMyTime</span>
        </Link>
        {onNavigate && <SearchBox className="mx-4 mb-4 md:hidden" onNavigate={onNavigate} />}
        <nav className="flex-1 space-y-1 overflow-y-auto px-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item)
            return (
              <Link key={item.to} to={item.to} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={`${itemBase} ${active ? itemActive : itemIdle}`}>
                <Icon name={item.icon} size={20} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
      <div className="border-t border-outline-variant/40 px-4 pt-4">
        <NavLink to="/settings" onClick={onNavigate} className={({ isActive: a }) => `${itemBase} ${a ? itemActive : itemIdle}`}>
          <Icon name="settings" size={20} />
          <span>Settings</span>
        </NavLink>
      </div>
    </div>
  )
}

function greeting(date: Date) {
  const h = date.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function UserMenu() {
  const { user, logout } = useAuth()
  const { preference, setPreference } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const themes: { value: ThemePreference; icon: string; label: string }[] = [
    { value: 'light', icon: 'light_mode', label: 'Light' },
    { value: 'dark', icon: 'dark_mode', label: 'Dark' },
    { value: 'system', icon: 'contrast', label: 'System' },
  ]

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="User profile menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 transition-colors hover:bg-surface-container-high"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-fixed text-label-md font-semibold text-on-primary-fixed-variant">
          {initials(user?.displayName)}
        </span>
        <Icon name="expand_more" size={18} className="text-on-surface-variant" />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl bg-surface-container-lowest p-2 shadow-lg ring-1 ring-outline-variant/60">
          <div className="px-3 py-2">
            <p className="truncate text-title-md text-on-surface">{user?.displayName}</p>
            <p className="truncate text-body-sm text-on-surface-variant">{user?.email}</p>
          </div>
          <div className="my-1 border-t border-outline-variant/40" />
          <div className="px-3 py-2">
            <p className="mb-2 text-label-sm text-on-surface-variant uppercase">Theme</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-container-low p-1" role="radiogroup" aria-label="Theme">
              {themes.map((t) => (
                <button
                  key={t.value}
                  role="radio"
                  aria-checked={preference === t.value}
                  onClick={() => setPreference(t.value)}
                  className={`flex flex-col items-center gap-0.5 rounded-md py-1.5 text-label-sm ${
                    preference === t.value ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={t.icon} size={16} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="my-1 border-t border-outline-variant/40" />
          <Link to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-body-md text-on-surface hover:bg-surface-container-low">
            <Icon name="settings" size={18} className="text-on-surface-variant" /> Settings
          </Link>
          <button onClick={() => void logout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-body-md text-on-surface hover:bg-surface-container-low">
            <Icon name="logout" size={18} className="text-on-surface-variant" /> Log out
          </button>
        </div>
      )}
    </div>
  )
}

export function AppLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const now = new Date(useNow(true, 60_000))
  const firstName = user?.displayName.split(/\s+/)[0] ?? ''

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-outline-variant/50 bg-surface-container-lowest lg:block">
        <Sidebar />
      </aside>

      {/* Mobile / tablet drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-inverse-surface/40 dark:bg-black/60" onClick={() => setMenuOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 bg-surface-container-lowest shadow-lg">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-outline-variant/50 bg-surface-container-lowest/90 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high lg:hidden"
              aria-label="Open menu"
            >
              <Icon name="menu" size={22} />
            </button>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-title-md text-on-surface">
                {greeting(now)}, {firstName}!
              </span>
              <span className="text-label-sm text-on-surface-variant">
                {now.toLocaleDateString(LOCALE, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <SearchBox className="hidden w-64 md:block" />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8">
          {/* Pages are loaded on demand; the shell stays visible meanwhile. */}
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}

export function PageHeader({ title, description, actions, icon, eyebrow }: { title: string; description?: string; actions?: ReactNode; icon?: string; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1">{eyebrow}</div>}
        <div className="flex items-center gap-3">
          {icon && (
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-fixed text-primary dark:text-on-primary-fixed-variant">
              <Icon name={icon} size={20} />
            </span>
          )}
          <h1 className="text-headline-lg text-on-surface">{title}</h1>
        </div>
        {description && <p className="mt-1 max-w-2xl text-body-lg text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
