import type { CategoryComparison } from '../../types'
import { formatDuration } from '../../utils/format'
import { ProgressBar } from '../ui/Feedback'

/**
 * Design "Planned vs Actual Time": per category a planned bar (neutral) above an actual bar (primary),
 * both on the same scale, with "actual / planned" as text so the comparison never relies on colour.
 */
export function PlanActualBars({ data, limit = 5 }: { data: CategoryComparison[]; limit?: number }) {
  const rows = data.filter((c) => c.dueSeconds > 0 || c.actualSeconds > 0).slice(0, limit)
  const max = Math.max(1, ...rows.map((r) => Math.max(r.dueSeconds, r.actualSeconds)))
  return (
    <div className="space-y-4">
      {rows.map((c) => (
        <div key={c.categoryId}>
          <div className="mb-1.5 flex justify-between gap-2">
            <span className="flex items-center gap-1.5 text-label-md text-on-surface">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
            </span>
            <span className="text-label-sm text-on-surface-variant tabular-nums">
              {formatDuration(c.actualSeconds)} / {formatDuration(c.dueSeconds)}
            </span>
          </div>
          <div className="space-y-1">
            <ProgressBar value={(c.dueSeconds / max) * 100} tone="bg-surface-dim" track="bg-surface-container-high" label={`${c.name} planned`} />
            <ProgressBar value={(c.actualSeconds / max) * 100} tone="bg-primary" track="bg-surface-container-low" label={`${c.name} actual`} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function PlanActualLegend() {
  return (
    <div className="flex items-center gap-4">
      <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
        <span className="h-2.5 w-2.5 rounded-sm bg-surface-dim" /> Planned
      </span>
      <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
        <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Actual
      </span>
    </div>
  )
}
