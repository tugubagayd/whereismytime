import type { Insight } from '../../types'
import { Icon } from '../ui/Icon'

const style = {
  ATTENTION: { box: 'bg-warning-container/60', tile: 'bg-warning-container text-on-warning-container', icon: 'warning', label: 'Needs attention' },
  NEUTRAL: { box: 'bg-primary-fixed/40', tile: 'bg-primary-fixed text-on-primary-fixed-variant', icon: 'insights', label: 'Note' },
  POSITIVE: { box: 'bg-tertiary-fixed/30', tile: 'bg-tertiary-fixed/80 text-on-tertiary-fixed-variant', icon: 'verified', label: 'Positive' },
}

const titles: Record<string, string> = {
  UNDER_PLAN: 'Below plan',
  OVER_PLAN: 'Above plan',
  NOT_STARTED: 'Planned but not started',
  UNPLANNED: 'Unplanned time',
  TASK_COMPLETION: 'Plan adherence',
  MISSED_TASKS: 'Open tasks',
  OVERPLANNED_DAYS: 'Overplanned days',
  ON_TRACK: 'On track',
  NO_PLAN: 'No plan yet',
  IN_PROGRESS: 'Day in progress',
}

/** Insight cards (design "Your Time Insights"): tone shown by icon + label, never colour alone. */
export function InsightCards({ insights, limit = 3 }: { insights: Insight[]; limit?: number }) {
  return (
    <ul className="space-y-3">
      {insights.slice(0, limit).map((i, idx) => {
        const s = style[i.tone]
        return (
          <li key={`${i.type}-${i.categoryId ?? idx}`} className={`flex items-start gap-3 rounded-xl p-4 ${s.box}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${s.tile}`}>
              <Icon name={s.icon} size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-title-md text-on-surface">
                <span className="sr-only">{s.label}: </span>
                {titles[i.type] ?? 'Insight'}
              </p>
              <p className="mt-0.5 text-body-sm text-on-surface-variant">{i.message}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
