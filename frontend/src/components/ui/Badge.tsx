import type { Category, Productivity } from '../../types'
import { productivityLabel } from '../../utils/format'

const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm whitespace-nowrap'

const tone: Record<Productivity, string> = {
  PRODUCTIVE: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant',
  NEUTRAL: 'bg-surface-container-high text-on-surface-variant',
  DISTRACTING: 'bg-warning-container text-on-warning-container',
}

export function ProductivityBadge({ value }: { value: Productivity }) {
  return <span className={`${pill} ${tone[value]}`}>{productivityLabel[value]}</span>
}

/** Category label: coloured dot + name (colour is the user's own category colour). */
export function CategoryTag({ category }: { category: Pick<Category, 'name' | 'color'> }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-label-md text-on-surface">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
      <span className="truncate">{category.name}</span>
    </span>
  )
}

/** Category pill tinted with the category colour (design: tinted background + saturated text). */
export function CategoryPill({ category }: { category: Pick<Category, 'name' | 'color'> }) {
  return (
    <span className={`${pill} text-on-surface`} style={{ backgroundColor: `${category.color}26` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: category.color }} />
      {category.name}
    </span>
  )
}

const priorityTone = {
  HIGH: 'bg-error-container text-on-error-container',
  MEDIUM: 'bg-primary-fixed text-on-primary-fixed-variant',
  LOW: 'bg-surface-container-high text-on-surface-variant',
}

export function PriorityBadge({ value }: { value: 'LOW' | 'MEDIUM' | 'HIGH' }) {
  return <span className={`${pill} ${priorityTone[value]}`}>{value.charAt(0) + value.slice(1).toLowerCase()} priority</span>
}

const statusTone: Record<string, string> = {
  ON_TRACK: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant',
  COMPLETED: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant',
  OVER_PLAN: 'bg-secondary-fixed text-on-secondary-fixed-variant',
  UNDER_PLAN: 'bg-warning-container text-on-warning-container',
  NOT_STARTED: 'bg-warning-container text-on-warning-container',
  MISSED: 'bg-warning-container text-on-warning-container',
  UPCOMING: 'bg-primary-fixed text-on-primary-fixed-variant',
  PENDING: 'bg-primary-fixed text-on-primary-fixed-variant',
  IN_PROGRESS: 'bg-primary-fixed text-on-primary-fixed-variant',
  UNPLANNED: 'bg-surface-container-high text-on-surface-variant',
  SKIPPED: 'bg-surface-container-high text-on-surface-variant',
  PLANNED: 'bg-surface-container-high text-on-surface-variant',
}

export function StatusBadge({ value, label }: { value: string; label: string }) {
  return <span className={`${pill} ${statusTone[value] ?? statusTone.UNPLANNED}`}>{label}</span>
}
