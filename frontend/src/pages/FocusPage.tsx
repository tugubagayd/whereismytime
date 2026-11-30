import { useCallback, useEffect, useRef, useState } from 'react'
import { focusApi, plannerApi } from '../api/endpoints'
import { FocusRing } from '../components/focus/FocusRing'
import { FocusSettingsForm } from '../components/focus/FocusSettingsForm'
import { FocusStatsPanel } from '../components/focus/FocusStatsPanel'
import { HistoryBrowser, SessionList } from '../components/focus/FocusHistory'
import { PomodoroProgress } from '../components/focus/PomodoroProgress'
import { liveFocused, mmss, playChime, typeLabel } from '../components/focus/focusUtils'
import { PageHeader } from '../components/layout/AppLayout'
import { TaskForm } from '../components/planner/TaskForm'
import { CategoryPill, PriorityBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback'
import { compactControlClass } from '../components/ui/styles'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { errorMessage, useApi } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import { useConfirm } from '../hooks/useConfirm'
import { useNow } from '../hooks/useNow'
import type { FocusSession, FocusType } from '../types'
import { formatDuration, isoDate } from '../utils/format'

type Preset = 'pomodoro' | '45' | '60' | 'custom'
const SOUND_KEY = 'wimt.focus.sound'

export function FocusPage() {
  const { confirm, dialog: confirmDialog } = useConfirm()
  const categories = useCategories()
  const current = useApi(() => focusApi.current(), [])
  const stats = useApi(() => focusApi.stats(), [])
  const history = useApi(() => focusApi.history(0, 5), [])
  const today = stats.data?.date ?? isoDate()
  const plan = useApi(() => plannerApi.get(today), [today])

  const [preset, setPreset] = useState<Preset>('pomodoro')
  const [customMinutes, setCustomMinutes] = useState('30')
  const [title, setTitle] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [choosingTask, setChoosingTask] = useState(false)
  const [dialog, setDialog] = useState<'settings' | 'task' | 'history' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off')
  const [lastFinished, setLastFinished] = useState<FocusSession | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const finishing = useRef<number | null>(null)

  const session = current.data
  const active = !!session && (session.status === 'RUNNING' || session.status === 'PAUSED')
  const now = useNow(active)
  const settings = stats.data?.settings
  const cycle = stats.data?.cycle
  const focused = session ? liveFocused(session, now) : 0
  const remaining = session ? session.plannedSeconds - focused : 0

  const { reload: reloadCurrent } = current
  const { reload: reloadStats } = stats
  const { reload: reloadHistory } = history
  const refreshAll = useCallback(() => {
    void reloadCurrent()
    void reloadStats()
    void reloadHistory()
  }, [reloadCurrent, reloadStats, reloadHistory])

  // Keep statistics fresh while a session runs.
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => void reloadStats(), 60_000)
    return () => window.clearInterval(id)
  }, [active, reloadStats])

  // When the countdown reaches zero, end the session on the server (it decides COMPLETED vs INTERRUPTED).
  // `finishing` makes sure this happens only once per session.
  const expired = !!session && session.status === 'RUNNING' && remaining <= 0
  useEffect(() => {
    if (!expired || !session || finishing.current === session.id) return
    finishing.current = session.id
    focusApi
      .stop(session.id)
      .then((done) => {
        if (sound) playChime()
        setLastFinished(done)
      })
      .catch(() => undefined) // the server may already have completed it
      .finally(refreshAll)
  }, [expired, session, sound, refreshAll])

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await action()
      if (success) setInfo(success)
      refreshAll()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const minutesFor = () => {
    if (preset === 'pomodoro') return settings?.focusMinutes ?? 25
    if (preset === 'custom') return Number(customMinutes)
    return Number(preset)
  }

  const startFocus = () => {
    const minutes = minutesFor()
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
      setError('Choose a duration between 1 and 240 minutes.')
      return
    }
    setLastFinished(null)
    void run(() =>
      focusApi.start({
        type: 'FOCUS',
        minutes,
        title: title.trim() || undefined,
        categoryId: !taskId && categoryId ? Number(categoryId) : undefined,
        plannedTaskId: taskId ? Number(taskId) : undefined,
      }),
    )
  }

  const startBreak = (type: FocusType) => {
    setLastFinished(null)
    void run(() => focusApi.start({ type }))
  }

  const stop = async () => {
    if (!session) return
    if (session.type === 'FOCUS' && remaining > 5 && !(await confirm({ title: 'Stop session', message: 'Stop this session now? It will be saved as interrupted.', confirmLabel: 'Stop session' }))) return
    void run(() => focusApi.stop(session.id).then(setLastFinished))
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void stageRef.current?.requestFullscreen?.()
  }

  const toggleSound = () => {
    setSound((s) => {
      localStorage.setItem(SOUND_KEY, s ? 'off' : 'on')
      return !s
    })
  }

  const openTasks = plan.data?.tasks.filter((t) => t.status === 'PLANNED') ?? []
  const linkedTask = session?.plannedTaskId
    ? plan.data?.tasks.find((t) => t.id === session.plannedTaskId)
    : taskId
      ? plan.data?.tasks.find((t) => String(t.id) === taskId)
      : undefined

  const isBreak = session ? session.type !== 'FOCUS' : false
  const sessionNo = cycle ? cycle.completedInSet + 1 : 1
  const statusLabel = !session ? 'Ready' : session.status === 'PAUSED' ? 'Paused' : isBreak ? 'On a break' : 'In progress'
  const idleMinutes = minutesFor()
  // The break that is due now comes from the server (long after a completed set).
  const nextBreak: FocusType = cycle?.breakDue ?? 'SHORT_BREAK'

  const s = stats.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Focus Mode"
        icon="self_improvement"
        description="Stay focused, manage your sessions, and build lasting deep work habits."
        actions={
          <>
            <Button variant="secondary" icon="fullscreen" onClick={toggleFullscreen}>
              Fullscreen
            </Button>
            <Button variant="secondary" icon="tune" onClick={() => setDialog('settings')} disabled={!settings} aria-label="Edit intervals">
              Intervals
            </Button>
          </>
        }
      />

      {error && <Alert>{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      <div className="grid items-start gap-6 xl:grid-cols-12">
        {/* ---------------- Left: timer stage ---------------- */}
        <div className="space-y-6 xl:col-span-7">
          <div ref={stageRef} className="relative overflow-clip rounded-xl bg-surface-container-lowest p-6 shadow-sm dark:ring-1 dark:ring-outline-variant [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:justify-center">
            <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-primary-fixed/50 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-secondary-fixed/50 blur-3xl" aria-hidden />
            <div className="relative">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${session?.status === 'RUNNING' ? 'animate-pulse bg-primary' : session ? 'bg-warning' : 'bg-outline'}`} />
                  <span className="text-label-md tracking-wider text-primary uppercase dark:text-on-primary-fixed-variant">{statusLabel}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={toggleSound} className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high" title={sound ? 'Chime on' : 'Chime off'} aria-label={sound ? 'Turn chime off' : 'Turn chime on'}>
                    <Icon name={sound ? 'notifications_active' : 'notifications_off'} />
                  </button>
                </div>
              </div>

              {current.loading && !current.data && !current.error ? (
                <Spinner />
              ) : (
                <FocusRing progress={session ? focused / session.plannedSeconds : 0} tone={isBreak ? 'tertiary' : 'primary'}>
                  <span className="text-label-md tracking-wider text-on-surface-variant uppercase">
                    {session ? typeLabel[session.type] : 'Deep work'}
                    {(!session || session.type === 'FOCUS') && cycle && ` • Session ${sessionNo} of ${cycle.cyclesPerSet}`}
                  </span>
                  <span className="my-2 font-mono text-[56px] leading-none font-semibold tracking-tight text-on-surface tabular-nums sm:text-[64px]" aria-live="off">
                    {session ? mmss(remaining) : mmss(idleMinutes * 60)}
                  </span>
                  <span className="flex max-w-[220px] items-center gap-1 truncate text-label-md text-tertiary">
                    {session ? (
                      <>
                        <Icon name="check_circle" size={16} /> {formatDuration(focused)} focused
                      </>
                    ) : (
                      <span className="text-on-surface-variant">{idleMinutes} min session</span>
                    )}
                  </span>
                </FocusRing>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {!session && (
                  <>
                    <Button icon="play_arrow" iconClassName="icon-filled" className="px-6 py-3 text-title-lg" onClick={startFocus} loading={busy}>
                      Start Session
                    </Button>
                    <Button variant="tonal" icon="fast_forward" className="py-3" onClick={() => startBreak(nextBreak)} disabled={busy}>
                      Start {nextBreak === 'LONG_BREAK' ? 'long' : 'short'} break
                    </Button>
                  </>
                )}
                {session?.status === 'RUNNING' && (
                  <Button icon="pause" iconClassName="icon-filled" className="px-6 py-3 text-title-lg" onClick={() => void run(() => focusApi.pause(session.id))} loading={busy}>
                    Pause
                  </Button>
                )}
                {session?.status === 'PAUSED' && (
                  <Button icon="play_arrow" iconClassName="icon-filled" className="px-6 py-3 text-title-lg" onClick={() => void run(() => focusApi.resume(session.id))} loading={busy}>
                    Resume
                  </Button>
                )}
                {session && (
                  <Button variant="tonal" icon="stop" iconClassName="icon-filled" className="py-3" onClick={() => void stop()} disabled={busy}>
                    Stop
                  </Button>
                )}
              </div>

              {!session && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2" role="radiogroup" aria-label="Session length">
                  {(
                    [
                      ['pomodoro', `${settings?.focusMinutes ?? 25} min (Pomodoro)`],
                      ['45', '45 min (Standard)'],
                      ['60', '60 min (Deep Dive)'],
                      ['custom', 'Custom'],
                    ] as [Preset, string][]
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      role="radio"
                      aria-checked={preset === value}
                      onClick={() => setPreset(value)}
                      className={`rounded-lg px-3 py-1.5 text-label-lg transition-colors ${
                        preset === value ? 'bg-primary-fixed text-on-primary-fixed-variant' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  {preset === 'custom' && (
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(e.target.value)}
                      className={`${compactControlClass} w-20`}
                      aria-label="Custom minutes"
                    />
                  )}
                </div>
              )}

              {lastFinished && !session && (
                <div className="mt-5 rounded-lg bg-tertiary-fixed/30 px-4 py-3 text-center text-body-sm text-on-surface">
                  {lastFinished.type === 'FOCUS'
                    ? lastFinished.status === 'COMPLETED'
                      ? `Session complete: ${formatDuration(lastFinished.focusedSeconds)} focused. Time for a ${nextBreak === 'LONG_BREAK' ? 'long' : 'short'} break.`
                      : `Session stopped after ${formatDuration(lastFinished.focusedSeconds)}.`
                    : 'Break finished. Ready for the next focus session?'}
                </div>
              )}

              {settings && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-container-low/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-md text-on-surface-variant">
                    <span>
                      <strong className="text-on-surface">Focus:</strong> {settings.focusMinutes}m
                    </span>
                    <span aria-hidden>•</span>
                    <span>
                      <strong className="text-on-surface">Short break:</strong> {settings.shortBreakMinutes}m
                    </span>
                    <span aria-hidden>•</span>
                    <span>
                      <strong className="text-on-surface">Long break:</strong> {settings.longBreakMinutes}m
                    </span>
                    <span aria-hidden>•</span>
                    <span>
                      <strong className="text-on-surface">Cycles:</strong> {settings.cycles}
                    </span>
                  </div>
                  <button onClick={() => setDialog('settings')} className="inline-flex items-center gap-1 text-label-md text-primary hover:underline">
                    Edit intervals <Icon name="edit" size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Pomodoro set progress */}
          {s && <PomodoroProgress stats={s} session={session} focused={focused} />}

          {/* Linked task */}
          <Card>
            {linkedTask ? (
              <div className="mb-4 flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-fixed text-secondary">
                    <Icon name="assignment" />
                  </span>
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap gap-1.5">
                      <CategoryPill category={linkedTask.category} />
                      <PriorityBadge value={linkedTask.priority} />
                    </div>
                    <h2 className="text-headline-sm text-on-surface">{linkedTask.title}</h2>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-label-sm text-on-surface-variant">Estimated</span>
                  <span className="text-title-lg text-on-surface tabular-nums">{formatDuration(linkedTask.plannedMinutes * 60)}</span>
                </div>
              </div>
            ) : (
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                  <Icon name="assignment" />
                </span>
                <div>
                  <h2 className="text-headline-sm text-on-surface">{session?.title ?? 'What will you focus on?'}</h2>
                  <p className="text-body-sm text-on-surface-variant">
                    {session ? (session.category ? session.category.name : 'No category') : 'Link a planned task, or name the session and pick a category.'}
                  </p>
                </div>
              </div>
            )}
            {linkedTask?.description && <p className="mb-4 text-body-md text-on-surface-variant">{linkedTask.description}</p>}

            {!session && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <input
                  aria-label="Session title"
                  placeholder={linkedTask ? linkedTask.title : 'Session title (optional)'}
                  className={compactControlClass}
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <select aria-label="Category" className={compactControlClass} value={linkedTask ? String(linkedTask.category.id) : categoryId} disabled={!!linkedTask} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">No category</option>
                  {categories.active.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!session && choosingTask && (
              <div className="mb-4">
                {openTasks.length ? (
                  <select
                    aria-label="Planned task"
                    className={`${compactControlClass} w-full`}
                    value={taskId}
                    onChange={(e) => {
                      setTaskId(e.target.value)
                      setChoosingTask(false)
                    }}
                  >
                    <option value="">No linked task</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} · {t.category.name} · {formatDuration(t.plannedMinutes * 60)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-body-sm text-on-surface-variant">No open tasks planned for today.</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 pt-4">
              <Button variant="tonal" icon="sync_alt" onClick={() => setChoosingTask((c) => !c)} disabled={!!session}>
                {taskId ? 'Change planned task' : 'Select existing planned task'}
              </Button>
              {taskId && !session ? (
                <Button variant="ghost" icon="link_off" onClick={() => setTaskId('')}>
                  Unlink
                </Button>
              ) : (
                <Button variant="ghost" icon="add" className="text-primary" onClick={() => setDialog('task')} disabled={!!session}>
                  Create new task
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* ---------------- Right: analytics ---------------- */}
        <div className="space-y-6 xl:col-span-5">
          {stats.error && <Alert>{stats.error}</Alert>}
          {s && <FocusStatsPanel stats={s} />}

          <Card
            title="Recent Focus Sessions"
            action={
              <button onClick={() => setDialog('history')} className="text-label-md text-primary hover:underline">
                View all history
              </button>
            }
          >
            {history.data && history.data.content.length === 0 ? (
              <EmptyState icon="center_focus_strong" title="No sessions yet" description="Start your first focus session to build your history." />
            ) : (
              <SessionList sessions={history.data?.content ?? []} />
            )}
          </Card>
        </div>
      </div>

      <Modal open={dialog === 'settings'} title="Focus intervals" onClose={() => setDialog(null)}>
        {dialog === 'settings' && settings && (
          <FocusSettingsForm
            settings={settings}
            onCancel={() => setDialog(null)}
            onSaved={() => {
              setDialog(null)
              void stats.reload()
            }}
          />
        )}
      </Modal>
      <Modal open={dialog === 'task'} title="Create task for today" onClose={() => setDialog(null)}>
        {dialog === 'task' && (
          <TaskForm
            date={today}
            categories={categories.all}
            onCancel={() => setDialog(null)}
            onSaved={async () => {
              setDialog(null)
              const fresh = await plannerApi.get(today)
              void plan.reload()
              const newest = [...fresh.tasks].sort((a, b) => b.id - a.id)[0]
              if (newest) setTaskId(String(newest.id))
            }}
          />
        )}
      </Modal>
      <Modal open={dialog === 'history'} title="Focus history" onClose={() => setDialog(null)}>
        {dialog === 'history' && <HistoryBrowser />}
      </Modal>
      {confirmDialog}
    </div>
  )
}

