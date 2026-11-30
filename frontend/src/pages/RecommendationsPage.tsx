import { useState } from 'react'
import { Link } from 'react-router-dom'
import { recommendationApi } from '../api/endpoints'
import { PageHeader } from '../components/layout/AppLayout'
import { StatusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, ProgressBar, Spinner } from '../components/ui/Feedback'
import { Icon } from '../components/ui/Icon'
import { Segmented } from '../components/ui/Segmented'
import { StatCard, TrendPill } from '../components/ui/StatCard'
import { errorMessage, useApi } from '../hooks/useApi'
import type { Recommendation, RecommendationOverview, RecoPriority } from '../types'
import { formatDate, formatDuration, LOCALE } from '../utils/format'

const typeIcon: Record<string, string> = {
  DISTRACTING_OVER_PLAN: 'timer_off',
  LONG_SESSIONS: 'call_split',
  PEAK_TIME: 'wb_twilight',
  POSTPONED_TASK: 'event_repeat',
  LOW_PLAN_COMPLETION: 'playlist_remove',
}

const priorityStyle: Record<RecoPriority, { pill: string; dot: string; tile: string; label: string }> = {
  HIGH: { pill: 'bg-error-container text-on-error-container', dot: 'bg-error', tile: 'bg-error-container text-on-error-container', label: 'High priority' },
  MEDIUM: { pill: 'bg-secondary-fixed text-on-secondary-fixed-variant', dot: 'bg-secondary', tile: 'bg-secondary-fixed text-secondary', label: 'Medium priority' },
  LOW: { pill: 'bg-primary-fixed text-on-primary-fixed-variant', dot: 'bg-primary', tile: 'bg-primary-fixed text-primary', label: 'Low priority' },
}

type Filter = 'ALL' | RecoPriority
type Decision = 'NEW' | 'ACCEPTED' | 'DISMISSED'

export function RecommendationsPage() {
  const overview = useApi(() => recommendationApi.overview(), [])
  const [data, setData] = useState<RecommendationOverview | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The latest overview: from a decision response when available, otherwise from the initial load.
  const view = data ?? overview.data

  const decide = async (key: string, status: Decision) => {
    setBusyKey(key)
    setError(null)
    try {
      setData(await recommendationApi.setStatus(key, status))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyKey(null)
    }
  }

  const reanalyze = async () => {
    setData(null)
    await overview.reload()
  }

  const items = view?.recommendations.filter((i) => filter === 'ALL' || i.recommendation.priority === filter) ?? []
  const history = view?.history ?? []
  const s = view?.summary

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Recommendations"
        icon="lightbulb"
        eyebrow={
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-fixed px-2.5 py-0.5 text-label-sm text-on-primary-fixed-variant">
            <Icon name="auto_awesome" size={14} /> Data-driven · rules on your own records
          </span>
        }
        description="Personalised suggestions to help you make better use of your time."
        actions={
          <>
            <Segmented
              label="Filter by priority"
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'HIGH', label: 'High impact' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'LOW', label: 'Low' },
              ]}
              value={filter}
              onChange={(v) => setFilter(v as Filter)}
            />
            <Button icon="refresh" onClick={() => void reanalyze()} loading={overview.loading && !!overview.data}>
              Re-analyze
            </Button>
          </>
        }
      />

      {(error || overview.error) && <Alert>{error ?? overview.error}</Alert>}
      {!view && overview.loading && <Spinner />}

      {view && s && (
        <>
          <section className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <StatCard
              label="Total Suggestions"
              icon="lightbulb"
              value={
                <span className="flex items-baseline gap-2">
                  {s.active}
                  {s.fresh > 0 && <TrendPill tone="neutral">+{s.fresh} new</TrendPill>}
                </span>
              }
              detail={`Evaluated from ${view.activityCount} logged blocks (${formatDate(view.from, { month: 'short', day: 'numeric' })} – ${formatDate(view.to, { month: 'short', day: 'numeric' })})`}
            />
            <StatCard
              label="Potential Savings"
              icon="savings"
              tone="tertiary"
              value={
                <span className="flex items-baseline gap-1">
                  {(s.potentialSecondsPerWeek / 3600).toFixed(1)}
                  <span className="text-title-lg text-on-surface-variant">hrs/wk</span>
                </span>
              }
              detail="Arithmetic estimate if you follow the time-saving suggestions"
            />
            <StatCard
              label="Plan Adherence"
              icon="insights"
              tone="primary"
              value={s.planAdherencePercent === undefined ? '—' : `${Math.round(s.planAdherencePercent)}%`}
              footer={<ProgressBar value={s.planAdherencePercent ?? 0} tone={(s.planAdherencePercent ?? 0) >= s.planAdherenceGoal ? 'bg-tertiary' : 'bg-primary'} label="Plan adherence" />}
              detail={s.tasksDecided ? `Planned tasks completed, last 28 days (goal ${s.planAdherenceGoal}%)` : 'No planned tasks in the last 28 days'}
            />
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-12">
            <div className="space-y-4 xl:col-span-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-headline-md text-on-surface">Priority Recommendations</h2>
                  <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm text-on-surface">{items.length} actionable</span>
                </div>
                <span className="text-label-md text-on-surface-variant">Ranked by priority & benefit</span>
              </div>

              {!view.enoughData ? (
                <Card>
                  <EmptyState
                    icon="hourglass_empty"
                    title="Not enough data yet"
                    description={`Recommendations need records on at least ${view.minActiveDays} days in the last 4 weeks — you have ${view.activeDays}. Keep tracking and they will appear here.`}
                    action={
                      <Link to="/activities">
                        <Button size="sm" icon="add">
                          Track activities
                        </Button>
                      </Link>
                    }
                  />
                </Card>
              ) : items.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="verified"
                    title={filter === 'ALL' ? 'No recommendations right now' : 'Nothing with this priority'}
                    description="Your recent data shows no clear pattern that needs attention. Dismissed and completed suggestions are in the history."
                  />
                </Card>
              ) : (
                items.map(({ recommendation: r, status }) => (
                  <RecommendationCard key={r.key} r={r} status={status} busy={busyKey === r.key} onDecide={(st) => void decide(r.key, st)} />
                ))
              )}
            </div>

            <div className="space-y-6 xl:col-span-5">
              <Card
                title={
                  <span className="flex items-center gap-2">
                    <Icon name="monitoring" className="text-primary" /> Time Management Insights
                  </span>
                }
                action={<span className="text-label-md text-on-surface-variant">Last 28 days</span>}
              >
                <div className="space-y-3">
                  <InsightTile icon="donut_large" tone="bg-primary-fixed text-primary" label="Top category" badge={view.insights.topCategory && <span className="rounded-full bg-primary px-2.5 py-0.5 text-label-sm text-on-primary">{Math.round(view.insights.topCategory.sharePercent)}% share</span>}>
                    {view.insights.topCategory ? (
                      <>
                        <p className="text-title-lg text-on-surface">{view.insights.topCategory.name}</p>
                        <p className="text-body-sm text-on-surface-variant">{formatDuration(view.insights.topCategory.seconds)} logged</p>
                      </>
                    ) : (
                      <p className="text-body-sm text-on-surface-variant">No tracked time yet</p>
                    )}
                  </InsightTile>
                  <InsightTile icon="wb_twilight" tone="bg-tertiary-fixed/70 text-tertiary" label="Peak efficiency zone" badge={view.insights.peakZone && <span className="text-label-md text-tertiary">{view.insights.peakZone.sessions} sessions</span>}>
                    {view.insights.peakZone ? (
                      <>
                        <p className="text-title-lg text-on-surface capitalize">
                          {view.insights.peakZone.label} ({view.insights.peakZone.range})
                        </p>
                        <p className="text-body-sm text-on-surface-variant">Longest productive sessions: {formatDuration(view.insights.peakZone.averageSeconds)} on average</p>
                      </>
                    ) : (
                      <p className="text-body-sm text-on-surface-variant">Needs at least 3 productive sessions in one part of the day</p>
                    )}
                  </InsightTile>
                  <InsightTile icon="sync_problem" tone="bg-error-container text-on-error-container" label="Friction task" badge={view.insights.friction && <span className="rounded-full bg-error-container px-2.5 py-0.5 text-label-sm text-on-error-container">Postponed {view.insights.friction.postponedCount}×</span>}>
                    {view.insights.friction ? (
                      <p className="text-title-lg text-on-surface">{view.insights.friction.title}</p>
                    ) : (
                      <p className="text-body-sm text-on-surface-variant">No postponed tasks</p>
                    )}
                  </InsightTile>
                </div>
                <div className="mt-5 border-t border-outline-variant/40 pt-4">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="text-title-md text-on-surface">Plan adherence</span>
                    <span className="text-headline-sm text-on-surface tabular-nums">
                      {s.planAdherencePercent === undefined ? '—' : `${Math.round(s.planAdherencePercent)}%`}{' '}
                      <span className="text-label-md text-on-surface-variant">(goal {s.planAdherenceGoal}%)</span>
                    </span>
                  </div>
                  <ProgressBar value={s.planAdherencePercent ?? 0} label="Plan adherence" />
                  {s.planAdherencePercent !== undefined && (
                    <p className="mt-2 text-body-sm text-on-surface-variant">
                      {s.planAdherencePercent >= s.planAdherenceGoal
                        ? 'You are at or above your adherence goal.'
                        : `${Math.round(s.planAdherenceGoal - s.planAdherencePercent)} percentage points below the goal, based on ${s.tasksDecided} past planned tasks.`}
                    </p>
                  )}
                </div>
              </Card>

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <Icon name="history" className="text-secondary" /> Recommendation History
                  </span>
                }
              >
                {history.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No decisions yet. Accept or dismiss a recommendation to see it here.</p>
                ) : (
                  <ul className="space-y-2">
                    {history.map((h) => (
                      <li key={h.key} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-container-low">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            h.status === 'ACCEPTED' ? 'bg-tertiary-fixed/70 text-tertiary' : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          <Icon name={h.status === 'ACCEPTED' ? 'check_circle' : 'close'} size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-title-md text-on-surface">{h.title}</p>
                          <p className="text-label-sm text-on-surface-variant">{new Date(h.updatedAt).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}</p>
                        </div>
                        <StatusBadge value={h.status === 'ACCEPTED' ? 'COMPLETED' : 'SKIPPED'} label={h.status === 'ACCEPTED' ? 'Accepted' : 'Dismissed'} />
                        <button
                          onClick={() => void decide(h.key, 'NEW')}
                          disabled={busyKey === h.key}
                          title="Undo decision"
                          aria-label={`Undo decision for ${h.title}`}
                          className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-high hover:text-primary"
                        >
                          <Icon name="undo" size={18} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function InsightTile({ icon, tone, label, badge, children }: { icon: string; tone: string; label: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-surface-container-low/70 p-4">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon name={icon} size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center justify-between gap-2">
          <span className="text-label-sm tracking-wider text-on-surface-variant uppercase">{label}</span>
          {badge}
        </div>
        {children}
      </div>
    </div>
  )
}

function RecommendationCard({ r, status, busy, onDecide }: { r: Recommendation; status: 'NEW' | 'ACCEPTED'; busy: boolean; onDecide: (s: Decision) => void }) {
  const p = priorityStyle[r.priority]
  return (
    <article className="rounded-xl bg-surface-container-lowest p-6 shadow-sm dark:ring-1 dark:ring-outline-variant">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-sm ${p.pill}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${p.dot}`} />
            {p.label}
          </span>
          <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-label-sm text-on-surface-variant">{r.tag}</span>
          {status === 'ACCEPTED' && <StatusBadge value="PENDING" label="Accepted" />}
        </div>
        <span className="inline-flex items-center gap-1 text-label-md text-on-surface-variant">
          <Icon name="query_stats" size={16} /> From the last 28 days
        </span>
      </div>
      <div className="flex gap-4">
        <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl sm:flex ${p.tile}`}>
          <Icon name={typeIcon[r.type] ?? 'lightbulb'} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-headline-sm text-on-surface">{r.title}</h3>
          <p className="mt-1 text-body-lg text-on-surface-variant">{r.description}</p>

          <div className="mt-4 flex gap-2 rounded-lg bg-surface-container-low p-3">
            <Icon name="tips_and_updates" className="text-primary" />
            <p className="text-body-md text-on-surface">
              <strong>Suggestion:</strong> {r.suggestion}
            </p>
          </div>

          {r.expectedBenefit && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-tertiary-fixed/50 px-3 py-1.5 text-label-lg text-on-tertiary-fixed-variant">
              <Icon name="verified" size={18} /> Expected benefit: {r.expectedBenefit}
            </div>
          )}

          {r.evidence.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-2">
              {r.evidence.map((e) => (
                <div key={e.label} className="rounded-md bg-surface-container-high/60 px-2 py-1 text-label-sm">
                  <dt className="inline text-on-surface-variant">{e.label}: </dt>
                  <dd className="inline font-semibold text-on-surface tabular-nums">{e.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {status === 'NEW' ? (
              <>
                <Button icon="check" onClick={() => onDecide('ACCEPTED')} loading={busy}>
                  Accept
                </Button>
                <Button variant="tonal" onClick={() => onDecide('DISMISSED')} disabled={busy}>
                  Dismiss
                </Button>
              </>
            ) : (
              <Button variant="tonal" icon="undo" onClick={() => onDecide('NEW')} disabled={busy}>
                Undo
              </Button>
            )}
            <Link to={r.action.path} className="ml-auto inline-flex items-center gap-1 text-label-lg text-primary hover:underline">
              {r.action.label} <Icon name="arrow_forward" size={16} />
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
