import type { FocusStats } from '../../types'
import { formatDate, formatDuration } from '../../utils/format'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'
import { StatCard, TrendPill } from '../ui/StatCard'
import { FocusWeekChart } from './FocusWeekChart'

/** Right column of Focus Mode: four metric cards and the weekly focus trend. */
export function FocusStatsPanel({ stats: s }: { stats: FocusStats }) {
  const yesterdayDelta = s.todayFocusSeconds - s.yesterdayFocusSeconds
  const finishedToday = s.completedToday + s.interruptedToday
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <StatCard
          label="Today's Focus Time"
          icon="schedule"
          value={formatDuration(s.todayFocusSeconds)}
          valueClassName="text-headline-lg"
          footer={
            <TrendPill tone={yesterdayDelta >= 0 ? 'positive' : 'neutral'}>
              <Icon name={yesterdayDelta >= 0 ? 'trending_up' : 'trending_down'} size={14} />
              {yesterdayDelta >= 0 ? '+' : '−'}
              {formatDuration(Math.abs(yesterdayDelta))} vs yesterday
            </TrendPill>
          }
        />
        <StatCard
          label="Completed Sessions"
          icon="task_alt"
          tone="secondary"
          value={`${s.completedToday} ${s.completedToday === 1 ? 'session' : 'sessions'}`}
          valueClassName="text-headline-lg"
          footer={
            <TrendPill tone={s.interruptedToday ? 'neutral' : 'positive'}>
              {finishedToday === 0 ? 'None yet today' : `${Math.round((s.completedToday / finishedToday) * 100)}% finished`}
            </TrendPill>
          }
        />
        <StatCard
          label="Avg Session Length"
          icon="speed"
          value={s.averageSampleSize ? `${Math.round(s.averageSessionSeconds / 60)} min` : '—'}
          valueClassName="text-headline-lg"
          detail={s.averageSampleSize ? `Completed sessions, last 30 days (${s.averageSampleSize})` : 'No completed sessions yet'}
        />
        <StatCard
          label="Weekly Total"
          icon="date_range"
          tone="secondary"
          value={formatDuration(s.weekTotalSeconds)}
          valueClassName="text-headline-lg"
          detail={
            s.weeklyTargetSeconds
              ? `Target: ${formatDuration(s.weeklyTargetSeconds)} (${Math.round((s.weekTotalSeconds / s.weeklyTargetSeconds) * 100)}%)`
              : 'No weekly target set'
          }
        />
      </div>

      <Card
        title="Weekly Focus Trend"
        subtitle="Hours of focus per day this week"
        action={
          <span className="rounded-md bg-surface-container-high px-2 py-1 text-label-sm text-on-surface-variant">
            {formatDate(s.weekStart, { month: 'short', day: 'numeric' })} – {formatDate(s.weekEnd, { month: 'short', day: 'numeric' })}
          </span>
        }
      >
        <FocusWeekChart stats={s} />
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3 text-label-md text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <Icon name="local_fire_department" size={16} className="text-warning" /> Current streak: <strong className="text-on-surface">{s.currentStreakDays} days</strong>
          </span>
          <span>
            Best streak: <strong className="text-on-surface">{s.bestStreakDays} days</strong>
          </span>
        </div>
      </Card>
    </>
  )
}
