import type { ReactNode } from 'react'
import { Icon } from './Icon'

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = {
    error: { box: 'bg-error-container/60 text-on-error-container', icon: 'error' },
    success: { box: 'bg-tertiary-fixed/40 text-on-tertiary-fixed-variant', icon: 'check_circle' },
    info: { box: 'bg-primary-fixed/50 text-on-primary-fixed-variant', icon: 'info' },
  }[kind]
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-body-sm ${styles.box}`}>
      <Icon name={styles.icon} size={18} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-body-sm text-on-surface-variant" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
      {label}
    </div>
  )
}

export function EmptyState({ title, description, action, icon = 'inbox' }: { title: string; description?: string; action?: ReactNode; icon?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-outline-variant px-6 py-10 text-center">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
        <Icon name={icon} />
      </span>
      <p className="text-title-md text-on-surface">{title}</p>
      {description && <p className="mt-1 max-w-sm text-body-sm text-on-surface-variant">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Thin progress bar used for goal completion and planned-vs-actual rows. */
export function ProgressBar({ value, tone = 'bg-primary', track = 'bg-surface-container-high', label }: { value: number; tone?: string; track?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full ${track}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`h-full rounded-full transition-all duration-500 ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  )
}
