import type { Task } from '../../types'
import { formatClockTime, formatDuration } from '../../utils/format'
import { CategoryPill, PriorityBadge, StatusBadge } from '../ui/Badge'
import { Icon } from '../ui/Icon'

interface Props {
  task: Task
  canStart: boolean
  onToggleComplete: () => void
  onStart: () => void
  onEdit: () => void
  onReschedule: () => void
  onSkip: () => void
  onDelete: () => void
}

function IconButton({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`rounded-lg p-2 text-on-surface-variant transition-colors ${
        danger ? 'hover:bg-error-container hover:text-on-error-container' : 'hover:bg-surface-container-high hover:text-on-surface'
      }`}
    >
      <Icon name={icon} size={18} />
    </button>
  )
}

export function TaskRow({ task, canStart, onToggleComplete, onStart, onEdit, onReschedule, onSkip, onDelete }: Props) {
  const done = task.status === 'COMPLETED'
  const skipped = task.status === 'SKIPPED'
  return (
    <li className={`flex flex-wrap items-start gap-4 rounded-lg bg-surface-container-low/50 px-4 py-3 transition-colors hover:bg-surface-container-low ${skipped ? 'opacity-60' : ''}`}>
      <input
        type="checkbox"
        checked={done}
        onChange={onToggleComplete}
        className="mt-1 h-4 w-4 cursor-pointer rounded accent-[var(--color-primary)]"
        aria-label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
      />
      <div className="w-28 shrink-0 pt-0.5">
        <p className="text-label-md text-on-surface tabular-nums">{formatClockTime(task.plannedStart)}</p>
        <p className="text-label-sm text-on-surface-variant tabular-nums">
          to {formatClockTime(task.plannedEnd)} · {formatDuration(task.plannedMinutes * 60)}
        </p>
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-title-md ${done ? 'text-on-surface-variant line-through' : 'text-on-surface'}`}>{task.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <CategoryPill category={task.category} />
          <PriorityBadge value={task.priority} />
          {done && <StatusBadge value="COMPLETED" label="Completed" />}
          {skipped && <StatusBadge value="SKIPPED" label="Skipped" />}
          {task.postponedCount > 0 && (
            <span className="inline-flex items-center gap-1 text-label-sm text-on-surface-variant">
              <Icon name="history" size={14} /> Postponed {task.postponedCount}×
            </span>
          )}
          {task.linkedActualSeconds > 0 && (
            <span className="inline-flex items-center gap-1 text-label-sm text-on-surface-variant tabular-nums">
              <Icon name="timer" size={14} /> Tracked {formatDuration(task.linkedActualSeconds)}
            </span>
          )}
        </div>
        {task.description && <p className="mt-1 text-body-sm text-on-surface-variant">{task.description}</p>}
      </div>
      <div className="flex items-center gap-0.5">
        {!done && !skipped && canStart && (
          <button
            type="button"
            onClick={onStart}
            title="Start a timer linked to this task"
            className="mr-1 inline-flex items-center gap-1 rounded-lg bg-primary-fixed px-2.5 py-1.5 text-label-md text-on-primary-fixed-variant hover:bg-primary-fixed-dim/60"
          >
            <Icon name="play_arrow" size={16} filled /> Start
          </button>
        )}
        <IconButton icon="edit" label="Edit" onClick={onEdit} />
        {!done && <IconButton icon="event_repeat" label="Move to another day" onClick={onReschedule} />}
        {!done && <IconButton icon={skipped ? 'undo' : 'block'} label={skipped ? 'Restore' : 'Skip'} onClick={onSkip} />}
        <IconButton icon="delete" label="Delete" onClick={onDelete} danger />
      </div>
    </li>
  )
}
