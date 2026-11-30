import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { activityApi, analysisApi, plannerApi } from '../api/endpoints'
import { InsightCards } from '../components/analysis/InsightCards'
import { PageHeader } from '../components/layout/AppLayout'
import { RescheduleForm } from '../components/planner/RescheduleForm'
import { TaskForm } from '../components/planner/TaskForm'
import { TaskRow } from '../components/planner/TaskRow'
import { CategoryPill, CategoryTag, StatusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, ProgressBar, Spinner } from '../components/ui/Feedback'
import { Textarea } from '../components/ui/Field'
import { compactControlClass } from '../components/ui/styles'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { errorMessage, useApi } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import { useConfirm } from '../hooks/useConfirm'
import type { Task } from '../types'
import { addDays, formatDate, formatDuration, isoDate, statusLabel } from '../utils/format'

type Dialog = { kind: 'new' } | { kind: 'edit'; task: Task } | { kind: 'move'; task: Task } | null

/** The day can come from the URL (global search links), e.g. /planner?date=2026-03-10. */
export function PlannerPage() {
  const { search } = useLocation()
  return <PlannerView key={search} initialDate={new URLSearchParams(search).get('date')} />
}

function PlannerView({ initialDate }: { initialDate: string | null }) {
  const { confirm, dialog: confirmDialog } = useConfirm()
  const categories = useCategories()
  const [date, setDate] = useState(() => (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : isoDate()))
  const [dialog, setDialog] = useState<Dialog>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const plan = useApi(() => plannerApi.get(date), [date])
  const analysis = useApi(() => analysisApi.planVsActual(date, date), [date])
  const today = analysis.data?.today ?? isoDate()
  const missed = useApi(
    () => (date === today ? analysisApi.planVsActual(addDays(today, -7), addDays(today, -1)) : Promise.resolve(undefined)),
    [date, today],
  )

  const refresh = () => {
    void plan.reload()
    void analysis.reload()
    void missed.reload()
  }

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setActionError(null)
    setInfo(null)
    try {
      await action()
      if (success) setInfo(success)
      refresh()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const missedTasks = missed.data?.tasks.filter((t) => t.outcome === 'MISSED') ?? []
  const data = plan.data
  const summary = analysis.data?.summary

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Planner"
        description="Plan your day in time blocks, then compare it with what really happened."
        actions={
          <>
            <div className="inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest p-1 shadow-sm ring-1 ring-inset ring-outline-variant/60">
              <button onClick={() => setDate(addDays(date, -1))} className="rounded-md p-1 text-on-surface-variant hover:bg-surface-container-high" aria-label="Previous day">
                <Icon name="chevron_left" size={18} />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className={`${compactControlClass} border-0 py-1 focus:ring-0`}
                aria-label="Plan date"
              />
              <button onClick={() => setDate(addDays(date, 1))} className="rounded-md p-1 text-on-surface-variant hover:bg-surface-container-high" aria-label="Next day">
                <Icon name="chevron_right" size={18} />
              </button>
            </div>
            <Button variant="secondary" onClick={() => setDate(today)} disabled={date === today}>
              Today
            </Button>
            <Button icon="add" onClick={() => setDialog({ kind: 'new' })}>
              Add task
            </Button>
          </>
        }
      />

      {actionError && <Alert>{actionError}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      {missedTasks.length > 0 && (
        <Card
          title="Unfinished from the last 7 days"
          subtitle="Move them to today or skip them so your plan stays realistic."
          action={<span className="rounded-full bg-warning-container px-2.5 py-0.5 text-label-sm text-on-warning-container">{missedTasks.length} open</span>}
        >
          <ul className="space-y-2">
            {missedTasks.map(({ task }) => (
              <li key={task.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-warning-container/40 px-3 py-2.5">
                {/* On narrow screens the date and title take the first line, the actions the second. */}
                <span className="flex min-w-0 basis-full items-center gap-3 sm:flex-1 sm:basis-0">
                  <span className="w-14 shrink-0 text-label-md text-on-surface-variant tabular-nums">{formatDate(task.date, { month: 'short', day: 'numeric' })}</span>
                  <span className="truncate text-title-md text-on-surface">{task.title}</span>
                </span>
                <CategoryPill category={task.category} />
                <Button size="sm" variant="secondary" icon="today" onClick={() => void run(() => plannerApi.reschedule(task.id, today), `"${task.title}" moved to today.`)}>
                  Move to today
                </Button>
                <Button size="sm" variant="ghost" icon="block" onClick={() => void run(() => plannerApi.setStatus(task.id, 'SKIPPED'))}>
                  Skip
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}
          subtitle={data ? `${data.taskCount} scheduled blocks · ${formatDuration(data.plannedMinutes * 60)} planned` : undefined}
          action={
            data && data.taskCount > 0 ? (
              <span className="rounded-full bg-tertiary-fixed/60 px-2.5 py-0.5 text-label-sm text-on-tertiary-fixed-variant tabular-nums">
                {data.completedCount} / {data.taskCount} done
              </span>
            ) : undefined
          }
        >
          {plan.error && <Alert>{plan.error}</Alert>}
          {plan.loading && !data && <Spinner />}
          {data && data.tasks.length === 0 && (
            <EmptyState
              title="Nothing planned for this day"
              description="Add time blocks for what you intend to do. Overlapping blocks are not allowed, so planned time is never double-counted."
              icon="event_note"
              action={<Button size="sm" icon="add" onClick={() => setDialog({ kind: 'new' })}>Add task</Button>}
            />
          )}
          {data && data.tasks.length > 0 && (
            <ul className="space-y-2">
              {data.tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  canStart={date === today}
                  onToggleComplete={() => void run(() => plannerApi.setStatus(t.id, t.status === 'COMPLETED' ? 'PLANNED' : 'COMPLETED'))}
                  onStart={() =>
                    void run(
                      () => activityApi.startTimer({ name: t.title, categoryId: t.category.id, plannedTaskId: t.id }),
                      `Timer started for "${t.title}". Stop it from My Activities or the dashboard.`,
                    )
                  }
                  onEdit={() => setDialog({ kind: 'edit', task: t })}
                  onReschedule={() => setDialog({ kind: 'move', task: t })}
                  onSkip={() => void run(() => plannerApi.setStatus(t.id, t.status === 'SKIPPED' ? 'PLANNED' : 'SKIPPED'))}
                  onDelete={async () => {
                    if (await confirm({ title: 'Delete task', message: `Delete "${t.title}" from your plan?`, confirmLabel: 'Delete', danger: true }))
                      void run(() => plannerApi.removeTask(t.id))
                  }}
                />
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Plan vs Reality" subtitle={date === today ? 'So far today' : formatDate(date)} action={<Icon name="compare_arrows" className="text-primary" />}>
            {analysis.loading && !analysis.data && <Spinner />}
            {summary && (
              <>
                <dl className="mb-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-surface-container-low p-3">
                    <dt className="text-label-sm text-on-surface-variant">Planned (due)</dt>
                    <dd className="mt-0.5 text-headline-sm text-on-surface tabular-nums">{formatDuration(summary.dueSeconds)}</dd>
                  </div>
                  <div className="rounded-lg bg-surface-container-low p-3">
                    <dt className="text-label-sm text-on-surface-variant">Tracked</dt>
                    <dd className="mt-0.5 text-headline-sm text-on-surface tabular-nums">{formatDuration(summary.actualSeconds)}</dd>
                  </div>
                </dl>
                {summary.dueSeconds > 0 && (
                  <div className="mb-4">
                    <div className="mb-1.5 flex justify-between text-label-md">
                      <span className="text-on-surface-variant">Plan covered</span>
                      <span className="text-on-surface tabular-nums">{Math.round(summary.planCoverPercent ?? 0)}%</span>
                    </div>
                    <ProgressBar value={summary.planCoverPercent ?? 0} label="Plan covered" />
                  </div>
                )}
                {analysis.data!.categories.length > 0 && (
                  <ul className="mb-4 space-y-2">
                    {analysis.data!.categories.map((c) => (
                      <li key={c.categoryId} className="flex items-center gap-2">
                        <span className="flex-1">
                          <CategoryTag category={c} />
                        </span>
                        <span className="text-label-sm text-on-surface-variant tabular-nums">
                          {formatDuration(c.actualSeconds)} / {formatDuration(c.dueSeconds)}
                        </span>
                        <StatusBadge value={c.status} label={statusLabel[c.status]} />
                      </li>
                    ))}
                  </ul>
                )}
                <InsightCards insights={analysis.data!.insights.filter((i) => i.type !== 'IN_PROGRESS')} limit={4} />
              </>
            )}
          </Card>

          {data && <NotesCard key={`${data.date}|${data.notes ?? ''}`} initial={data.notes ?? ''} onSave={(notes) => run(() => plannerApi.saveNotes(date, notes), 'Notes saved.')} />}
        </div>
      </div>

      <Modal
        open={dialog !== null}
        title={dialog?.kind === 'new' ? 'Add planned task' : dialog?.kind === 'move' ? 'Reschedule task' : 'Edit task'}
        onClose={() => setDialog(null)}
      >
        {dialog?.kind === 'move' && (
          <RescheduleForm
            task={dialog.task}
            today={today}
            onCancel={() => setDialog(null)}
            onDone={() => {
              setDialog(null)
              refresh()
            }}
          />
        )}
        {(dialog?.kind === 'new' || dialog?.kind === 'edit') && (
          <TaskForm
            date={date}
            task={dialog.kind === 'edit' ? dialog.task : undefined}
            categories={categories.all}
            onCancel={() => setDialog(null)}
            onSaved={() => {
              setDialog(null)
              refresh()
            }}
          />
        )}
      </Modal>
      {confirmDialog}
    </div>
  )
}


/** Notes for the day. Remounted (via `key`) whenever the stored notes change, so no syncing effect is needed. */
function NotesCard({ initial, onSave }: { initial: string; onSave: (notes: string) => Promise<void> }) {
  const [notes, setNotes] = useState(initial)
  const [saving, setSaving] = useState(false)
  return (
    <Card title="Notes" action={<Icon name="sticky_note_2" className="text-secondary" />}>
      <div className="space-y-3">
        <Textarea label="Notes for this day" id="plan-notes" rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Button
          size="sm"
          variant="secondary"
          icon="save"
          loading={saving}
          disabled={notes === initial}
          onClick={async () => {
            setSaving(true)
            await onSave(notes)
            setSaving(false)
          }}
        >
          Save notes
        </Button>
      </div>
    </Card>
  )
}
