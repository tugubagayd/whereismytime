import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { analysisApi } from '../api/endpoints'
import { InsightCards } from '../components/analysis/InsightCards'
import { RangeFilter, type Range } from '../components/analysis/RangeFilter'
import { CategoryPieChart } from '../components/charts/CategoryPieChart'
import { PlanActualChart } from '../components/charts/PlanActualChart'
import { TrendLineChart } from '../components/charts/TrendLineChart'
import { WeekdayBarChart } from '../components/charts/WeekdayBarChart'
import { PageHeader } from '../components/layout/AppLayout'
import { CategoryPill, CategoryTag, StatusBadge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, ProgressBar, Spinner } from '../components/ui/Feedback'
import { StatCard } from '../components/ui/StatCard'
import { compactControlClass } from '../components/ui/styles'
import { Icon } from '../components/ui/Icon'
import { Segmented } from '../components/ui/Segmented'
import { useApi } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import type { Granularity, PlanVsActual } from '../types'
import { addDays, formatDate, formatDuration, formatSignedDuration, isoDate, statusLabel, weekStart } from '../utils/format'

type Tab = 'plan' | 'patterns' | 'trends'

const TABS: { id: Tab; label: string; icon: string; description: string }[] = [
  { id: 'plan', label: 'Plan vs Reality', icon: 'compare_arrows', description: 'How your planned time compares with what you actually recorded.' },
  { id: 'patterns', label: 'Behavioral Analytics', icon: 'analytics', description: 'Where your time goes, when you are most productive and what you tend to postpone.' },
  { id: 'trends', label: 'Reports', icon: 'assessment', description: 'Weekly and monthly reports with fair period-over-period comparisons.' },
]

const tableHead = 'text-left text-label-sm tracking-wider text-outline uppercase'
const rowCls = 'bg-surface-container-low/50 transition-colors hover:bg-surface-container-low'

const outcomeLabel = { COMPLETED: 'Completed', PENDING: 'Pending', MISSED: 'Missed', SKIPPED: 'Skipped' }

function pct(v?: number | null) {
  return v === undefined || v === null ? '—' : `${Math.round(v)}%`
}

export function AnalyticsPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'plan') as Tab
  const current = TABS.find((t) => t.id === tab)!
  return (
    <div className="space-y-6">
      <PageHeader
        title={current.label}
        icon={current.icon}
        description={current.description}
        actions={<Segmented role="tablist" label="Analytics views" options={TABS.map((t) => ({ value: t.id, label: t.label }))} value={tab} onChange={(t) => setParams({ tab: t })} />}
      />
      {tab === 'plan' && <PlanTab />}
      {tab === 'trends' && <TrendsTab />}
      {tab === 'patterns' && <PatternsTab />}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

function PlanTab() {
  const today = isoDate()
  const [range, setRange] = useState<Range>({ from: weekStart(today), to: today })
  const { data, error, loading } = useApi(() => analysisApi.planVsActual(range.from, range.to), [range])

  return (
    <div className="space-y-6">
      <RangeFilter today={today} value={range} onChange={setRange} />
      {error && <Alert>{error}</Alert>}
      {loading && !data && <Spinner />}
      {data && <PlanReport data={data} />}
    </div>
  )
}

function PlanReport({ data }: { data: PlanVsActual }) {
  const s = data.summary
  const uncompleted = data.tasks.filter((t) => t.outcome === 'MISSED' || t.outcome === 'SKIPPED')
  const underperformed = data.tasks.filter(
    (t) => t.outcome !== 'PENDING' && t.linkedCompletionPercent !== undefined && t.linkedCompletionPercent < 75,
  )
  const overplanned = data.days.filter((d) => d.overplanned)
  const insights = data.insights.filter((i) => i.type !== 'IN_PROGRESS')

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Planned Time (due so far)" icon="event_note" tone="primary" value={formatDuration(s.dueSeconds)} detail={`${formatDuration(s.plannedSeconds)} planned in total`} />
        <StatCard label="Actual Tracked Time" icon="schedule" tone="secondary" value={formatDuration(s.actualSeconds)} detail="Planned and unplanned activities" />
        <StatCard
          label="Plan Covered"
          icon="donut_small"
          tone="tertiary"
          value={pct(s.planCoverPercent)}
          footer={<ProgressBar value={s.planCoverPercent ?? 0} label="Plan covered" />}
          detail="Due planned time matched by actual time in the same category"
        />
        <StatCard
          label="Tasks Completed"
          icon="task_alt"
          tone="primary"
          value={pct(s.taskCompletionPercent)}
          detail={`${s.tasksCompleted} done · ${s.tasksMissed} missed · ${s.tasksSkipped} skipped · ${s.tasksPending} pending`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card title="Insights" subtitle="Generated from your recorded data only" className="xl:col-span-5" action={<Icon name="auto_awesome" className="text-primary" />}>
          {insights.length ? <InsightCards insights={insights} limit={6} /> : <p className="text-body-sm text-on-surface-variant">Nothing notable in this range.</p>}
        </Card>
        <Card
          title="Planned vs Actual by Category"
          subtitle="Planned = time that should already have happened"
          className="xl:col-span-7"
        >
          {data.categories.length ? <PlanActualChart data={data.categories} height={300} /> : <EmptyState icon="compare_arrows" title="No planned or tracked time in this range" />}
        </Card>
      </div>

      {data.categories.length > 0 && (
        <Card title="Category Comparison" subtitle="Deviations below max(15 min, 10%) count as on track">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-separate border-spacing-y-2 text-body-md">
              <thead>
                <tr className={tableHead}>
                  <th className="px-3 py-1 font-medium">Category</th>
                  <th className="px-3 py-1 text-right font-medium">Planned (due)</th>
                  <th className="px-3 py-1 text-right font-medium">Actual</th>
                  <th className="px-3 py-1 text-right font-medium">Difference</th>
                  <th className="px-3 py-1 text-right font-medium">Completion</th>
                  <th className="px-3 py-1 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.categories.map((c) => (
                  <tr key={c.categoryId} className={rowCls}>
                    <td className="rounded-l-lg px-3 py-2.5">
                      <CategoryTag category={c} />
                    </td>
                    <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(c.dueSeconds)}</td>
                    <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(c.actualSeconds)}</td>
                    <td className="px-3 py-2.5 text-right text-on-surface-variant tabular-nums">{c.dueSeconds > 0 ? formatSignedDuration(c.differenceSeconds) : '—'}</td>
                    <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{pct(c.completionPercent)}</td>
                    <td className="rounded-r-lg px-3 py-2.5 text-right">
                      <StatusBadge value={c.status} label={statusLabel[c.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Uncompleted Tasks" subtitle="Missed (left open on past days) or skipped" action={<Icon name="assignment_late" className="text-warning" />}>
          {uncompleted.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">None in this range.</p>
          ) : (
            <ul className="space-y-2">
              {uncompleted.map(({ task, outcome }) => (
                <li key={task.id} className="flex items-center gap-2 rounded-lg bg-surface-container-low/50 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-title-md text-on-surface">{task.title}</span>
                  <span className="text-label-sm text-on-surface-variant tabular-nums">{formatDate(task.date, { month: 'short', day: 'numeric' })}</span>
                  <StatusBadge value={outcome} label={outcomeLabel[outcome]} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Underperformed Tasks" subtitle="Linked tracked time below 75% of the plan" action={<Icon name="trending_down" className="text-secondary" />}>
          {underperformed.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">None — or no activities were linked to tasks. Start timers from the planner to link them.</p>
          ) : (
            <ul className="space-y-2">
              {underperformed.map(({ task, linkedCompletionPercent }) => (
                <li key={task.id} className="rounded-lg bg-surface-container-low/50 px-3 py-2">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-title-md text-on-surface">{task.title}</span>
                    <span className="text-label-sm text-on-surface-variant tabular-nums">
                      {formatDuration(task.linkedActualSeconds)} / {formatDuration(task.plannedMinutes * 60)}
                    </span>
                  </div>
                  <ProgressBar value={linkedCompletionPercent ?? 0} tone="bg-secondary" label={`${task.title} completion`} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Overplanned Days" subtitle="Finished days with more planned time than tracked time" action={<Icon name="event_busy" className="text-primary" />}>
          {overplanned.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">None in this range.</p>
          ) : (
            <ul className="space-y-2">
              {overplanned.map((d) => (
                <li key={d.date} className="flex items-center gap-2 rounded-lg bg-surface-container-low/50 px-3 py-2">
                  <span className="flex-1 text-title-md text-on-surface">{formatDate(d.date)}</span>
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {formatDuration(d.actualSeconds)} / {formatDuration(d.plannedSeconds)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------------------------

function TrendsTab() {
  const categories = useCategories()
  const [granularity, setGranularity] = useState<Granularity>('WEEK')
  const [categoryId, setCategoryId] = useState('')
  const periods = granularity === 'WEEK' ? 8 : 6
  const { data, error, loading } = useApi(
    () => analysisApi.trends(granularity, periods, categoryId ? Number(categoryId) : undefined),
    [granularity, categoryId],
  )
  const unit = granularity === 'WEEK' ? 'week' : 'month'
  const change = data?.comparison.changePercent

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Report period"
          options={[
            { value: 'WEEK', label: 'Weekly' },
            { value: 'MONTH', label: 'Monthly' },
          ]}
          value={granularity}
          onChange={(g) => setGranularity(g as Granularity)}
        />
        <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={compactControlClass}>
          <option value="">All categories</option>
          {categories.all.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {error && <Alert>{error}</Alert>}
      {loading && !data && <Spinner />}
      {data && (
        <>
          <div className="grid gap-6 sm:grid-cols-3">
            <StatCard
              label={`Daily Average This ${unit === 'week' ? 'Week' : 'Month'}`}
              icon="schedule"
              tone="primary"
              value={formatDuration(data.comparison.currentAverageDailySeconds)}
              detail={`Last ${unit}: ${formatDuration(data.comparison.previousAverageDailySeconds)} per day`}
            />
            <StatCard
              label={`Change vs Last ${unit === 'week' ? 'Week' : 'Month'}`}
              icon={change !== undefined && change < 0 ? 'trending_down' : 'trending_up'}
              tone={change !== undefined && change < 0 ? 'warning' : 'tertiary'}
              value={change === undefined ? '—' : `${change > 0 ? '+' : ''}${Math.round(change)}%`}
              detail="Compared by daily average, so a period in progress is compared fairly"
            />
            <StatCard
              label="Productive per Day"
              icon="center_focus_strong"
              tone="secondary"
              value={formatDuration(data.comparison.currentProductiveAverageSeconds)}
              detail={`Last ${unit}: ${formatDuration(data.comparison.previousProductiveAverageSeconds)}`}
            />
          </div>
          <Card title={`${granularity === 'WEEK' ? 'Weekly' : 'Monthly'} Trend`} subtitle="Average hours per day in each period; the current period counts elapsed days only">
            <TrendLineChart periods={data.periods} granularity={granularity} height={300} />
          </Card>
          <Card title={`${granularity === 'WEEK' ? 'Weekly' : 'Monthly'} Report`} subtitle="Totals per period, newest first">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-separate border-spacing-y-2 text-body-md">
                <thead>
                  <tr className={tableHead}>
                    <th className="px-3 py-1 font-medium">Period</th>
                    <th className="px-3 py-1 text-right font-medium">Tracked</th>
                    <th className="px-3 py-1 text-right font-medium">Productive</th>
                    <th className="px-3 py-1 text-right font-medium">Planned</th>
                    <th className="px-3 py-1 text-right font-medium">Avg / day</th>
                    <th className="px-3 py-1 text-right font-medium">Tasks done</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.periods].reverse().map((p) => (
                    <tr key={p.start} className={rowCls}>
                      <td className="rounded-l-lg px-3 py-2.5 whitespace-nowrap text-on-surface">
                        {formatDate(p.start, { month: 'short', day: 'numeric' })} – {formatDate(p.end, { month: 'short', day: 'numeric', year: 'numeric' })}
                        {!p.complete && (
                          <span className="ml-2">
                            <StatusBadge value="IN_PROGRESS" label={`In progress · ${p.daysElapsed}d`} />
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(p.trackedSeconds)}</td>
                      <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(p.productiveSeconds)}</td>
                      <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(p.plannedSeconds)}</td>
                      <td className="px-3 py-2.5 text-right text-on-surface tabular-nums">{formatDuration(p.averageDailySeconds)}</td>
                      <td className="rounded-r-lg px-3 py-2.5 text-right text-on-surface tabular-nums">{p.tasksPlanned ? `${p.tasksCompleted} / ${p.tasksPlanned}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

function PatternsTab() {
  const today = isoDate()
  const categories = useCategories()
  const [range, setRange] = useState<Range>({ from: addDays(today, -29), to: today })
  const [categoryId, setCategoryId] = useState('')
  const { data, error, loading } = useApi(
    () => analysisApi.summary(range.from, range.to, categoryId ? Number(categoryId) : undefined),
    [range, categoryId],
  )

  return (
    <div className="space-y-6">
      <RangeFilter today={today} value={range} onChange={setRange} categories={categories.all} categoryId={categoryId} onCategoryChange={setCategoryId} />
      {error && <Alert>{error}</Alert>}
      {loading && !data && <Spinner />}
      {data && (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Tracked" icon="schedule" tone="primary" value={formatDuration(data.totals.trackedSeconds)} detail={`${data.totals.daysInRange} days in range`} />
            <StatCard
              label="Average per Day"
              icon="avg_time"
              tone="secondary"
              value={formatDuration(data.totals.averageDailySeconds)}
              detail={`Over ${data.totals.daysElapsed} elapsed days, including days without records`}
            />
            <StatCard
              label="Active Days"
              icon="event_available"
              tone="tertiary"
              value={`${data.totals.activeDays} / ${data.totals.daysElapsed}`}
              footer={<ProgressBar value={data.totals.daysElapsed ? (data.totals.activeDays / data.totals.daysElapsed) * 100 : 0} tone="bg-tertiary" label="Active days" />}
            />
            <StatCard
              label="Daily Goal Met"
              icon="flag"
              tone="primary"
              value={data.productiveDays.dailyGoalMinutes ? `${data.productiveDays.goalMetDays} days` : '—'}
              detail={data.productiveDays.dailyGoalMinutes ? `Goal: ${formatDuration(data.productiveDays.dailyGoalMinutes * 60)} productive time` : 'Set a daily goal in Settings'}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            <Card title="Most Time-Consuming Categories" subtitle={`Breakdown of ${formatDuration(data.totals.trackedSeconds)} tracked in this range`} className="xl:col-span-5">
              {data.categories.length ? <CategoryPieChart data={data.categories} /> : <EmptyState icon="donut_large" title="No tracked time in this range" />}
            </Card>
            <Card title="Weekly Activity Pattern" subtitle="Average tracked time per weekday (days without records count as zero)" className="xl:col-span-7">
              <WeekdayBarChart data={data.weekdays} />
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Most Productive Days" subtitle="Ranked by time in categories you marked as Productive" action={<Icon name="emoji_events" className="text-tertiary" />}>
              {data.productiveDays.top.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">No productive time recorded in this range.</p>
              ) : (
                <ol className="space-y-2">
                  {data.productiveDays.top.map((d, i) => (
                    <li key={d.date} className="flex items-center gap-3 rounded-lg bg-surface-container-low/50 px-3 py-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-fixed text-label-sm text-on-primary-fixed-variant">{i + 1}</span>
                      <span className="flex-1 text-title-md text-on-surface">{formatDate(d.date, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                      <span className="text-label-lg text-on-surface tabular-nums">{formatDuration(d.productiveSeconds)}</span>
                      <span className="w-24 text-right text-label-sm whitespace-nowrap text-on-surface-variant tabular-nums">{Math.round(d.goalPercent)}% of goal</span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card title="Most Frequently Postponed Tasks" subtitle="Tasks from this range moved to a later day (their new date may be after the range)" action={<Icon name="history" className="text-warning" />}>
              {data.postponedTasks.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">No postponed tasks in this range.</p>
              ) : (
                <ul className="space-y-2">
                  {data.postponedTasks.map((t) => (
                    <li key={t.taskId} className="flex items-center gap-3 rounded-lg bg-surface-container-low/50 px-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-title-md text-on-surface">{t.title}</span>
                      <CategoryPill category={{ name: t.categoryName, color: t.categoryColor }} />
                      <span className="rounded-full bg-warning-container px-2.5 py-0.5 text-label-sm text-on-warning-container tabular-nums">{t.postponedCount}× postponed</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
