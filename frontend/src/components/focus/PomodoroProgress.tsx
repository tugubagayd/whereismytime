import type { FocusSession, FocusStats } from '../../types'
import { formatDuration } from '../../utils/format'
import { Card } from '../ui/Card'
import { ProgressBar } from '../ui/Feedback'
import { Icon } from '../ui/Icon'

/** Design "Pomodoro Set Progress": sessions of the current set plus the daily focus goal. */
export function PomodoroProgress({ stats, session, focused }: { stats: FocusStats; session?: FocusSession; focused: number }) {
  const { cycle } = stats
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Icon name="timelapse" className="text-primary" /> Pomodoro Set Progress
        </span>
      }
      action={<span className="text-label-md text-on-surface-variant">Set {cycle.setsCompletedToday + 1} today</span>}
    >
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: cycle.cyclesPerSet }, (_, i) => {
          const done = i < cycle.completedInSet
          const isActive = i === cycle.completedInSet && session?.type === 'FOCUS'
          return (
            <div key={i} className={`rounded-lg p-3 ${isActive ? 'bg-primary-fixed/40 ring-1 ring-primary/40' : 'bg-surface-container-low'}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className={`text-label-md ${isActive ? 'text-primary dark:text-on-primary-fixed-variant' : 'text-on-surface-variant'}`}>Session {i + 1}</span>
                <Icon name={done ? 'check_circle' : isActive ? 'radio_button_checked' : 'schedule'} size={18} filled={done || isActive} className={done ? 'text-tertiary' : isActive ? 'text-primary' : 'text-outline'} />
              </div>
              <ProgressBar value={done ? 100 : isActive ? (focused / (session?.plannedSeconds || 1)) * 100 : 0} tone={done ? 'bg-tertiary' : 'bg-primary'} label={`Session ${i + 1}`} />
              <span className={`mt-2 block text-label-sm ${isActive ? 'text-primary dark:text-on-primary-fixed-variant' : 'text-on-surface-variant'}`}>
                {done ? 'Finished' : isActive ? 'Active now' : 'Upcoming'}
              </span>
            </div>
          )
        })}
      </div>
      <div className="mb-1.5 flex justify-between text-label-md">
        <span className="text-on-surface-variant">Daily Focus Goal Progress</span>
        <span className="text-on-surface tabular-nums">
          {formatDuration(stats.todayFocusSeconds)} / {formatDuration(stats.dailyGoalSeconds)} goal
          {stats.dailyGoalSeconds > 0 && <span className="text-primary"> ({Math.round((stats.todayFocusSeconds / stats.dailyGoalSeconds) * 100)}%)</span>}
        </span>
      </div>
      <ProgressBar value={stats.dailyGoalSeconds ? (stats.todayFocusSeconds / stats.dailyGoalSeconds) * 100 : 0} tone="bg-gradient-to-r from-primary to-secondary" label="Daily focus goal" />
    </Card>
  )
}
