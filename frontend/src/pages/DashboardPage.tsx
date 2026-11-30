import { useState } from 'react'
import { Link } from 'react-router-dom'
import { analysisApi, dashboardApi, plannerApi } from '../api/endpoints'
import { ActivityForm } from '../components/activities/ActivityForm'
import { InsightCards } from '../components/analysis/InsightCards'
import { CategoryPieChart } from '../components/charts/CategoryPieChart'
import { DailyBarChart, DailyBarLegend } from '../components/charts/DailyBarChart'
import { PlanActualBars, PlanActualLegend } from '../components/charts/PlanActualBars'
import { TrendAreaChart } from '../components/charts/TrendAreaChart'
import { CategoryPill, StatusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, ProgressBar, Spinner } from '../components/ui/Feedback'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { StatCard, TrendPill } from '../components/ui/StatCard'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import { useNow } from '../hooks/useNow'
import type { Task } from '../types'
import { addDays, formatClock, formatClockTime, formatDate, formatDuration, hhmm, todayIn, weekStart } from '../utils/format'

function weekDelta(current: number, previousToDate: number, daysElapsed: number) {
  if (previousToDate === 0) return null
  const diff = current - previousToDate
  const span = daysElapsed >= 7 ? 'last week' : daysElapsed === 1 ? 'same day last week' : `same ${daysElapsed} days last week`
  return { positive: diff >= 0, text: `${diff >= 0 ? '+' : '−'}${formatDuration(Math.abs(diff))} vs ${span}` }
}

/** Status of a planned block for the "Today's Activities" table. */
function taskStatus(task: Task, isToday: boolean, nowMinutes: number) {
  if (task.status === 'COMPLETED') return { value: 'COMPLETED', label: 'Completed' }
  if (task.status === 'SKIPPED') return { value: 'SKIPPED', label: 'Skipped' }
  if (!isToday) return { value: 'PLANNED', label: 'Planned' }
  const [sh, sm] = hhmm(task.plannedStart).split(':').map(Number)
  const [eh, em] = hhmm(task.plannedEnd).split(':').map(Number)
  if (nowMinutes >= sh * 60 + sm && nowMinutes < eh * 60 + em) return { value: 'IN_PROGRESS', label: 'In progress' }
  if (nowMinutes >= eh * 60 + em) return { value: 'MISSED', label: 'Open' }
  return { value: 'PLANNED', label: 'Planned' }
}

export function DashboardPage() {
  const { user } = useAuth()
  const categories = useCategories()
  const [date, setDate] = useState<string | undefined>(undefined)
  const [adding, setAdding] = useState(false)
  const { data, error, loading, reload } = useApi(() => dashboardApi.get(date), [date])
  const trends = useApi(() => analysisApi.trends('WEEK', 8), [])
  const currentDate = data?.date
  const plan = useApi(() => (currentDate ? plannerApi.get(currentDate) : Promise.resolve(undefined)), [currentDate])
  const insights = useApi(
    () => (currentDate ? analysisApi.planVsActual(weekStart(currentDate), currentDate) : Promise.resolve(undefined)),
    [currentDate],
  )
  const now = useNow(true, 30_000)
  const liveNow = useNow(!!data?.runningTimer)
  // "Today" in the user's profile timezone (the same rule the server uses).
  const today = todayIn(user?.timezone ?? 'UTC', now)
  const isToday = date === undefined
  const goForward = () => {
    if (!currentDate) return
    const next = addDays(currentDate, 1)
    setDate(next >= today ? undefined : next)
  }

  const refreshAll = () => {
    void reload()
    void trends.reload()
    void plan.reload()
    void insights.reload()
  }

  const nowDate = new Date(now)
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes()
  const delta = data ? weekDelta(data.week.totalSeconds, data.week.previousWeekToDateSeconds, data.week.daysElapsed) : null
  const productiveShare = data && data.totalTrackedSeconds ? Math.round((data.productiveSeconds / data.totalTrackedSeconds) * 100) : 0
  // Average over weeks that have any tracked time, so weeks before the first record do not dilute it.
  const trackedWeeks = trends.data?.periods.filter((p) => p.daysElapsed && p.trackedSeconds > 0) ?? []
  const trendAvg = trackedWeeks.length
    ? trackedWeeks.reduce((s, p) => s + p.productiveSeconds / p.daysElapsed, 0) / trackedWeeks.length
    : 0
  const visibleInsights = insights.data?.insights.filter((i) => i.type !== 'IN_PROGRESS') ?? []

  return (
    <div className="flex flex-col">
      {/* Toolbar: period chip + actions */}
      <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-full bg-surface-container-lowest py-1 pr-1 pl-3 shadow-sm dark:ring-1 dark:ring-outline-variant">
            <span className={`h-2 w-2 rounded-full ${isToday ? 'animate-pulse bg-tertiary' : 'bg-outline'}`} />
            <span className="ml-1 text-label-md text-on-surface-variant">
              {isToday ? 'Today' : 'Viewing'} · {currentDate ? formatDate(currentDate, { weekday: 'short', month: 'short', day: 'numeric' }) : '…'}
            </span>
            <button onClick={() => currentDate && setDate(addDays(currentDate, -1))} className="ml-1 rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high" aria-label="Previous day">
              <Icon name="chevron_left" size={18} />
            </button>
            <button
              onClick={goForward}
              disabled={isToday || (!!currentDate && currentDate >= today)}
              className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high disabled:opacity-30"
              aria-label="Next day"
            >
              <Icon name="chevron_right" size={18} />
            </button>
            {!isToday && (
              <button onClick={() => setDate(undefined)} className="rounded-full px-2 py-0.5 text-label-sm text-primary hover:bg-primary-fixed/50">
                Today
              </button>
            )}
          </div>
          <button onClick={refreshAll} disabled={loading} className="hidden items-center gap-1 text-label-sm text-outline hover:text-on-surface-variant disabled:opacity-50 md:inline-flex">
            <Icon name="sync" size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data?.runningTimer ? (
            <Link to="/activities">
              <Button variant="primary" icon="timer" className="bg-tertiary hover:bg-tertiary">
                <span className="tabular-nums">Timer running · {formatClock((liveNow - new Date(data.runningTimer.startTime).getTime()) / 1000)}</span>
              </Button>
            </Link>
          ) : (
            <Link to="/focus">
              <Button icon="play_arrow" iconClassName="icon-filled">
                Start Focus Session
              </Button>
            </Link>
          )}
          <Button variant="secondary" icon="add" iconClassName="text-primary" onClick={() => setAdding(true)}>
            Add Activity
          </Button>
          <Link to="/planner">
            <Button variant="secondary" icon="calendar_today" iconClassName="text-secondary">
              Create Daily Plan
            </Button>
          </Link>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {/* KPI cards */}
          <section className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Tracked Time"
              icon="schedule"
              tone="primary"
              value={formatDuration(data.totalTrackedSeconds)}
              footer={
                delta ? (
                  <TrendPill tone={delta.positive ? 'positive' : 'neutral'}>
                    <Icon name={delta.positive ? 'trending_up' : 'trending_down'} size={14} />
                    {delta.text}
                  </TrendPill>
                ) : (
                  <TrendPill tone="neutral">
                    {data.activityCount} {data.activityCount === 1 ? 'activity' : 'activities'}
                  </TrendPill>
                )
              }
            />
            <StatCard
              label="Focus Time"
              icon="center_focus_strong"
              tone="secondary"
              value={formatDuration(data.focusSeconds)}
              footer={
                <div className="flex items-center justify-between">
                  <span className="text-body-sm text-on-surface-variant">
                    Productive: {formatDuration(data.productiveSeconds)} ({productiveShare}%)
                  </span>
                  <Link to="/focus" className="text-label-sm text-secondary hover:underline">
                    Focus mode
                  </Link>
                </div>
              }
            />
            <StatCard
              label="Daily Goal Completion"
              icon="task_alt"
              tone="tertiary"
              value={
                <div className="flex items-baseline justify-between gap-2">
                  <span>{Math.round(data.goalCompletionPercent)}%</span>
                  <span className="text-label-md text-on-surface-variant">
                    {formatDuration(data.productiveSeconds)} of {formatDuration(data.dailyGoalMinutes * 60)}
                  </span>
                </div>
              }
              footer={<ProgressBar value={data.goalCompletionPercent} label="Daily goal completion" />}
            />
            <StatCard
              label="Most Used Category"
              icon="bolt"
              tone="primary"
              valueClassName="text-headline-lg truncate"
              value={data.topCategory ? data.topCategory.name : '—'}
              footer={
                <div className="flex items-center justify-between">
                  {data.topCategory ? (
                    <>
                      <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-0.5 text-label-sm text-on-primary-fixed-variant tabular-nums">
                        {formatDuration(data.topCategory.seconds)}
                      </span>
                      <span className="text-label-sm text-on-surface-variant">{Math.round(data.topCategory.percent)}% share</span>
                    </>
                  ) : (
                    <span className="text-body-sm text-on-surface-variant">Nothing tracked yet</span>
                  )}
                </div>
              }
            />
          </section>

          {/* Charts */}
          <section className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7" title="Weekly Activity" subtitle="Daily tracked hours split by productive & other time" action={<DailyBarLegend />}>
              <DailyBarChart data={data.last7Days} highlight={data.date} />
            </Card>
            <Card className="lg:col-span-5" title="Category Distribution" subtitle={`Breakdown of your ${formatDuration(data.totalTrackedSeconds)} tracked ${isToday ? 'today' : 'on this day'}`}>
              {data.categoryBreakdown.length ? (
                <CategoryPieChart data={data.categoryBreakdown} />
              ) : (
                <EmptyState icon="donut_large" title="No time tracked on this day" description="Days without records count as zero — they are never skipped." />
              )}
            </Card>

            <Card
              className="lg:col-span-6"
              title="Planned vs Actual Time"
              subtitle={
                data.plan.tasksTotal
                  ? `${data.plan.tasksCompleted} of ${data.plan.tasksTotal} tasks done${isToday ? ' · compared up to now' : ''}`
                  : 'Plan your day to compare it with reality'
              }
              action={<PlanActualLegend />}
            >
              {data.plan.categories.some((c) => c.dueSeconds > 0 || c.actualSeconds > 0) ? (
                <PlanActualBars data={data.plan.categories} />
              ) : (
                <EmptyState
                  icon="compare_arrows"
                  title="Nothing to compare yet"
                  action={
                    <Link to="/planner">
                      <Button size="sm" icon="calendar_today">
                        Open planner
                      </Button>
                    </Link>
                  }
                />
              )}
            </Card>
            <Card
              className="lg:col-span-6"
              title="Productivity Trend"
              subtitle="Average productive hours per day, last 8 weeks"
              action={
                trends.data && (
                  <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-1 text-label-sm text-on-primary-fixed-variant tabular-nums">
                    Avg {formatDuration(trendAvg)}/day
                  </span>
                )
              }
            >
              {trends.error && <Alert>{trends.error}</Alert>}
              {trends.data ? <TrendAreaChart periods={trends.data.periods} /> : !trends.error && <Spinner />}
              <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-outline-variant/40 pt-4 sm:grid-cols-4">
                {[
                  ['This week', formatDuration(data.week.totalSeconds)],
                  ['Daily average', formatDuration(data.week.dailyAverageSeconds)],
                  ['Active days', `${data.week.activeDays} / ${data.week.daysElapsed}`],
                  ['Previous week', formatDuration(data.week.previousWeekTotalSeconds)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-label-sm text-on-surface-variant">{k}</dt>
                    <dd className="mt-0.5 text-title-md text-on-surface tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </section>

          {/* Today's activities + insights */}
          <section className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-12">
            <Card
              className="lg:col-span-7"
              title={isToday ? "Today's Activities" : 'Planned Activities'}
              subtitle={`${formatDate(data.date, { weekday: 'long', month: 'short', day: 'numeric' })} · ${plan.data?.taskCount ?? 0} scheduled blocks`}
              action={
                <Link to="/planner" className="text-label-md text-primary hover:underline">
                  View all
                </Link>
              }
            >
              {plan.data && plan.data.tasks.length === 0 ? (
                <EmptyState
                  icon="event_note"
                  title="No blocks scheduled"
                  description="Plan your day in time blocks to see them here."
                  action={
                    <Link to="/planner">
                      <Button size="sm" icon="add">
                        Create daily plan
                      </Button>
                    </Link>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[540px] space-y-2">
                    <div className="grid grid-cols-12 gap-3 px-3 py-2 text-label-sm tracking-wider text-outline uppercase">
                      <div className="col-span-5">Activity name</div>
                      <div className="col-span-3">Category</div>
                      <div className="col-span-2">Time</div>
                      <div className="col-span-2 text-right">Status</div>
                    </div>
                    {plan.data?.tasks.map((t) => {
                      const st = taskStatus(t, isToday, nowMinutes)
                      return (
                        <div key={t.id} className="grid grid-cols-12 items-center gap-3 rounded-lg bg-surface-container-low/50 px-3 py-3 transition-colors hover:bg-surface-container-low">
                          <div className="col-span-5 min-w-0">
                            <p className="truncate text-title-md text-on-surface">{t.title}</p>
                            <span className="text-label-sm text-on-surface-variant">{formatClockTime(t.plannedStart)}</span>
                          </div>
                          <div className="col-span-3 min-w-0">
                            <CategoryPill category={t.category} />
                          </div>
                          <div className="col-span-2 text-label-md text-on-surface tabular-nums">{formatDuration(t.plannedMinutes * 60)}</div>
                          <div className="col-span-2 text-right">
                            <StatusBadge value={st.value} label={st.label} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </Card>
            <Card
              className="lg:col-span-5"
              title="Your Time Insights"
              subtitle="Patterns detected this week from your recorded data"
              action={<Icon name="auto_awesome" className="text-primary" />}
            >
              {insights.data ? (
                visibleInsights.length ? (
                  <InsightCards insights={visibleInsights} />
                ) : (
                  <p className="text-body-sm text-on-surface-variant">Nothing notable yet this week.</p>
                )
              ) : (
                <Spinner />
              )}
              <Link to="/analytics?tab=plan" className="mt-4 inline-flex items-center gap-1 text-label-md text-primary hover:underline">
                See plan vs reality <Icon name="arrow_forward" size={16} />
              </Link>
            </Card>
          </section>
        </>
      )}

      <Modal open={adding} title="Add activity" onClose={() => setAdding(false)}>
        {adding && (
          <ActivityForm
            categories={categories.all}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false)
              refreshAll()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
