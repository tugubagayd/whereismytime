import type { ReactNode } from 'react'
import { IconTile, type Tone } from './Icon'

interface Props {
  label: string
  value: ReactNode
  detail?: ReactNode
  /** Material Symbols icon name for the tinted tile in the top-right corner. */
  icon?: string
  tone?: Tone
  /** Extra row under the value (trend pill, progress bar…). */
  footer?: ReactNode
  valueClassName?: string
  accent?: string
}

/** Metric card: label + icon tile, large tabular value, then a detail/trend row. */
export function StatCard({ label, value, detail, icon, tone = 'primary', footer, valueClassName = 'text-display-md lg:text-display-lg', accent }: Props) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm transition-shadow hover:shadow-md dark:ring-1 dark:ring-outline-variant">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label-md text-on-surface-variant">{label}</span>
        {icon && <IconTile name={icon} tone={tone} />}
      </div>
      <div className={`tabular-nums text-on-surface ${valueClassName}`} style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {footer}
      {detail && <p className="text-body-sm text-on-surface-variant">{detail}</p>}
    </div>
  )
}

/** Small pill for trends inside metric cards. */
export function TrendPill({ children, tone = 'positive' }: { children: ReactNode; tone?: 'positive' | 'negative' | 'neutral' }) {
  const cls = {
    positive: 'bg-tertiary-fixed/70 text-on-tertiary-fixed-variant',
    negative: 'bg-warning-container text-on-warning-container',
    neutral: 'bg-surface-container-high text-on-surface-variant',
  }[tone]
  return <span className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-label-sm ${cls}`}>{children}</span>
}
