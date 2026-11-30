import type { ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { Logo } from './Logo'

const highlights = [
  { icon: 'compare_arrows', text: 'Compare your plans with what really happened' },
  { icon: 'analytics', text: 'Discover patterns in how you spend your time' },
  { icon: 'insights', text: 'Get insights based only on your own data' },
]

/** Sign-in / sign-up shell: brand panel (gradient, as in the design's hero card) + form card. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="relative hidden w-[44%] max-w-xl overflow-hidden bg-gradient-to-br from-primary-container via-primary to-secondary p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg ring-2 ring-white/30">
            <Logo />
          </span>
          <span className="text-headline-sm tracking-tight">WhereIsMyTime</span>
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-label-sm tracking-wider uppercase">
            <Icon name="auto_awesome" size={14} /> Personal time analytics
          </span>
          <h2 className="mt-4 text-display-md">Know where your time goes — and where you want it to go.</h2>
          <ul className="mt-8 space-y-4">
            {highlights.map((h) => (
              <li key={h.icon} className="flex items-center gap-3 text-body-lg text-white/90">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  <Icon name={h.icon} size={20} />
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-label-md text-white/70">Plan · Track · Compare · Improve</p>
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" aria-hidden />
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <Logo />
              <span className="text-headline-sm tracking-tight text-on-surface">WhereIsMyTime</span>
            </div>
            <h1 className="text-headline-lg text-on-surface">{title}</h1>
            <p className="mt-1 text-body-md text-on-surface-variant">{subtitle}</p>
          </div>
          <div className="rounded-xl bg-surface-container-lowest p-6 shadow-sm ring-1 ring-outline-variant/40">{children}</div>
        </div>
      </main>
    </div>
  )
}
