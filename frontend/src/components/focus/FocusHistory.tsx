import { useState } from 'react'
import { focusApi } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import type { FocusSession } from '../../types'
import { formatDate, formatDuration, formatTime } from '../../utils/format'
import { StatusBadge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Spinner } from '../ui/Feedback'
import { Icon } from '../ui/Icon'

/** List of focus sessions with their status. */
export function SessionList({ sessions }: { sessions: FocusSession[] }) {
  return (
    <ul className="space-y-2">
      {sessions.map((s) => {
        const isBreak = s.type !== 'FOCUS'
        const icon = isBreak ? 'coffee' : s.status === 'COMPLETED' ? 'verified' : s.status === 'INTERRUPTED' ? 'timer_off' : 'timer'
        const tile = isBreak ? 'bg-surface-container-high text-on-surface-variant' : s.status === 'COMPLETED' ? 'bg-tertiary-fixed/70 text-tertiary' : 'bg-warning-container text-warning'
        const badge =
          s.status === 'COMPLETED' ? { value: 'COMPLETED', label: 'Completed' } : s.status === 'INTERRUPTED' ? { value: 'MISSED', label: 'Stopped' } : { value: 'IN_PROGRESS', label: 'Active' }
        return (
          <li key={s.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-container-low">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile}`}>
              <Icon name={icon} size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-title-md text-on-surface">{s.title ?? 'Focus session'}</p>
              <p className="text-label-sm text-on-surface-variant">
                {formatDate(s.sessionDate, { month: 'short', day: 'numeric' })} • {formatTime(s.startedAt)}
                {s.category && ` • ${s.category.name}`}
              </p>
            </div>
            <span className="text-label-lg text-on-surface tabular-nums">{formatDuration(s.focusedSeconds)}</span>
            <StatusBadge value={badge.value} label={badge.label} />
          </li>
        )
      })}
    </ul>
  )
}

/** Paged history for the "View all history" dialog. */
export function HistoryBrowser() {
  const [page, setPage] = useState(0)
  const data = useApi(() => focusApi.history(page, 10), [page])
  if (!data.data) return <Spinner />
  return (
    <div>
      {data.data.content.length === 0 ? <p className="text-body-sm text-on-surface-variant">No sessions yet.</p> : <SessionList sessions={data.data.content} />}
      {data.data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-label-md text-on-surface-variant">
          <span>
            Page {data.data.page + 1} of {data.data.totalPages}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button size="sm" variant="secondary" disabled={page + 1 >= data.data.totalPages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
