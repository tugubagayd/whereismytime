import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { simulatorApi } from '../api/endpoints'
import { PageHeader } from '../components/layout/AppLayout'
import { AllocationDonut, CurrentVsSimulatedChart } from '../components/simulator/SimulatorCharts'
import { ProductivityBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback'
import { Input } from '../components/ui/Field'
import { compactControlClass } from '../components/ui/styles'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { errorMessage, useApi } from '../hooks/useApi'
import { useConfirm } from '../hooks/useConfirm'
import type { Scenario, SimAllocation, SimResult } from '../types'
import { formatDate, formatDuration, formatSignedDuration } from '../utils/format'

const PERIODS = [7, 14, 28]

/** Signed hours with one decimal: 25200 → "+7.0 hrs". */
function signedHours(seconds: number) {
  const h = seconds / 3600
  return `${h > 0 ? '+' : h < 0 ? '−' : '±'}${Math.abs(h).toFixed(1)} hrs`
}

function downloadCsv(result: SimResult, name: string) {
  const header = ['Category', 'Productivity', 'Current min/day', 'Simulated min/day', 'Change min/day', 'Change h/week', 'Change h/12 weeks']
  const lines = result.rows.map((r) =>
    [
      `"${r.name.replace(/"/g, '""')}"`,
      r.productivity,
      Math.round(r.currentDailySeconds / 60),
      Math.round(r.proposedDailySeconds / 60),
      Math.round(r.deltaDailySeconds / 60),
      (r.deltaWeeklySeconds / 3600).toFixed(1),
      (r.delta12WeekSeconds / 3600).toFixed(1),
    ].join(','),
  )
  const meta = `# Baseline ${result.baseline.from} to ${result.baseline.to} (${result.baseline.days} days). Simulation, not a prediction.`
  const blob = new Blob([[meta, header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name.replace(/[^\w-]+/g, '_') || 'simulation'}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function SimulatorPage() {
  const { confirm, dialog } = useConfirm()
  const [days, setDays] = useState(28)
  const baseline = useApi(() => simulatorApi.baseline(days), [days])
  const scenarios = useApi(() => simulatorApi.scenarios(), [])
  const [active, setActive] = useState<Scenario | null>(null)
  const [name, setName] = useState('')
  const [proposed, setProposed] = useState<Record<number, number>>({}) // only categories the user changed
  const [result, setResult] = useState<SimResult | null>(null)
  const [simError, setSimError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const allocations: SimAllocation[] = useMemo(
    () => Object.entries(proposed).map(([id, m]) => ({ categoryId: Number(id), proposedMinutesPerDay: m })),
    [proposed],
  )

  // The calculation runs on the server (debounced while sliders move).
  useEffect(() => {
    const id = window.setTimeout(() => {
      simulatorApi
        .simulate(days, allocations)
        .then((r) => {
          setResult(r)
          setSimError(null)
        })
        .catch((e) => setSimError(errorMessage(e)))
    }, 250)
    return () => window.clearTimeout(id)
  }, [days, allocations])

  const loadScenario = (s: Scenario | null) => {
    setActive(s)
    setName(s?.name ?? '')
    setDays(s?.baselineDays ?? 28)
    setProposed(Object.fromEntries((s?.allocations ?? []).map((a) => [a.categoryId, a.proposedMinutesPerDay])))
    setInfo(null)
  }

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setInfo(success)
      await scenarios.reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const saveActive = () => {
    if (!active) {
      setSaveOpen(true)
      return
    }
    void run(async () => {
      const updated = await simulatorApi.updateScenario(active.id, { name: name.trim() || active.name, baselineDays: days, allocations })
      setActive(updated)
      setName(updated.name)
    }, 'Scenario saved.')
  }

  const remove = async () => {
    if (!active || !(await confirm({ title: 'Delete scenario', message: `Delete scenario "${active.name}"?`, confirmLabel: 'Delete', danger: true }))) return
    void run(async () => {
      await simulatorApi.deleteScenario(active.id)
      loadScenario(null)
    }, 'Scenario deleted.')
  }

  const rows = result?.rows ?? []
  const t = result?.totals
  const changed = allocations.length > 0
  const b = baseline.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="What If Simulator"
        icon="science"
        eyebrow={
          <span className="inline-flex items-center gap-1.5 text-label-md tracking-wider text-on-surface-variant uppercase">
            <Icon name="auto_fix_high" size={16} className="text-primary" /> Simulation on your recorded averages
          </span>
        }
        description="Explore alternative ways to spend your time and see how your week would be redistributed."
        actions={
          <>
            <Button variant="secondary" icon="ios_share" onClick={() => result && downloadCsv(result, name || 'simulation')} disabled={!result}>
              Export CSV
            </Button>
            <Button icon="add_circle" onClick={() => setSaveOpen(true)} disabled={!result}>
              Save as scenario
            </Button>
          </>
        }
      />

      {(error || baseline.error) && <Alert>{error ?? baseline.error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      {/* Hero */}
      <section className="relative overflow-clip rounded-xl bg-gradient-to-br from-primary-container via-primary to-secondary p-8 text-white shadow-md">
        <div className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-label-sm tracking-wider uppercase">
              <Icon name="auto_graph" size={14} /> Hypothetical redistribution
            </span>
            <h2 className="mt-3 text-headline-lg">
              {!t || !changed
                ? 'Move the sliders to simulate a different day.'
                : t.productiveWeeklyChange > 0
                  ? `You could redirect ${formatDuration(t.productiveWeeklyChange)} per week toward productive time.`
                  : t.productiveWeeklyChange < 0
                    ? `This scenario moves ${formatDuration(-t.productiveWeeklyChange)} per week away from productive time.`
                    : `This scenario redistributes ${formatDuration(t.freedWeeklySeconds)} per week.`}
            </h2>
            <p className="mt-2 max-w-xl text-body-lg text-white/85">
              Calculated from your recorded averages{b ? ` (${formatDate(b.from, { month: 'short', day: 'numeric' })} – ${formatDate(b.to, { month: 'short', day: 'numeric' })})` : ''}. It
              shows how time would be redistributed if the plan were followed — it is not a prediction.
            </p>
          </div>
          {t && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Productive / week', signedHours(t.productiveWeeklyChange)],
                ['Productive / month', signedHours((t.productiveWeeklyChange / 7) * 30)],
                ['Freed / week', `${(t.freedWeeklySeconds / 3600).toFixed(1)} hrs`],
                ['Distracting / week', signedHours(t.distractingWeeklyChange)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white/12 px-4 py-3 text-center ring-1 ring-white/15">
                  <p className="text-label-sm text-white/75">{label}</p>
                  <p className="mt-1 text-headline-sm tabular-nums">{value}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-12">
        {/* Configuration */}
        <div className="space-y-6 xl:col-span-7">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Icon name="tune" className="text-primary" /> Scenario Configuration
              </span>
            }
          >
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                onClick={() => loadScenario(null)}
                className={`rounded-full px-3 py-1 text-label-md ${!active ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'}`}
              >
                {active ? 'New scenario' : 'Unsaved scenario'}
              </button>
              {scenarios.data?.map((s) => (
                <button
                  key={s.id}
                  onClick={() => loadScenario(s)}
                  className={`rounded-full px-3 py-1 text-label-md ${active?.id === s.id ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'}`}
                >
                  {s.name}
                  {active?.id === s.id && ' (active)'}
                </button>
              ))}
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Icon name="edit_note" size={18} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-on-surface-variant" />
                <input
                  aria-label="Scenario name"
                  placeholder="Scenario name"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${compactControlClass} w-full py-2 pl-9`}
                />
              </div>
              <select aria-label="Baseline period" className={`${compactControlClass} py-2`} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    Baseline: last {p} days
                  </option>
                ))}
              </select>
              <button onClick={saveActive} disabled={busy || !result} className="rounded-lg bg-surface-container-high p-2 text-on-surface-variant hover:text-on-surface disabled:opacity-40" title="Save" aria-label="Save scenario">
                <Icon name="save" />
              </button>
              <button onClick={() => void remove()} disabled={busy || !active} className="rounded-lg bg-surface-container-high p-2 text-on-surface-variant hover:text-error disabled:opacity-40" title="Delete" aria-label="Delete scenario">
                <Icon name="delete" />
              </button>
              <Button variant="tonal" onClick={() => setProposed({})} disabled={!changed}>
                Reset
              </Button>
            </div>

            {b && t && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-container-low px-3 py-2 text-label-md">
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-outline" /> Recorded baseline: <strong className="text-on-surface tabular-nums">{formatDuration(t.currentDailySeconds)} / day</strong>
                  <span className="text-label-sm">({b.activeDays} of {b.days} days with records)</span>
                </span>
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-primary" /> Simulated: <strong className="text-primary tabular-nums dark:text-on-primary-fixed-variant">{formatDuration(t.proposedDailySeconds)} / day</strong>
                </span>
              </div>
            )}

            {simError && (
              <div className="mb-4">
                <Alert>{simError}</Alert>
              </div>
            )}
            {!b && baseline.loading && <Spinner />}
            {b && b.categories.length === 0 && <EmptyState icon="category" title="No categories" description="Create categories in Settings first." />}

            <div className="space-y-3">
              {b?.categories.map((c) => {
                // Same rounding as formatDuration (whole minutes, rounded down) so "Current" and the value agree.
                const currentMin = Math.floor(c.averageDailySeconds / 60)
                const value = proposed[c.categoryId] ?? currentMin
                const max = Math.max(480, Math.ceil((currentMin * 2) / 60) * 60, currentMin + 120)
                const delta = value * 60 - c.averageDailySeconds
                const isChanged = c.categoryId in proposed && Math.abs(delta) >= 60
                return (
                  <div key={c.categoryId} className="rounded-lg bg-surface-container-low/60 p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                        <span className="text-title-lg text-on-surface">{c.name}</span>
                        <span className="text-label-md text-on-surface-variant tabular-nums">Current: {formatDuration(c.averageDailySeconds)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-label-sm tabular-nums ${
                            !isChanged
                              ? 'bg-surface-container-high text-on-surface-variant'
                              : delta < 0
                                ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant'
                                : 'bg-primary-fixed text-on-primary-fixed-variant'
                          }`}
                        >
                          {isChanged ? formatSignedDuration(delta) : 'No change'}
                        </span>
                        <span className="w-16 text-right text-headline-sm text-on-surface tabular-nums">{formatDuration(value * 60)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-label-sm text-on-surface-variant">0h</span>
                      <input
                        type="range"
                        min={0}
                        max={max}
                        step={5}
                        value={value}
                        onChange={(e) => setProposed({ ...proposed, [c.categoryId]: Number(e.target.value) })}
                        className="h-1.5 flex-1 cursor-pointer"
                        style={{ accentColor: c.color }}
                        aria-label={`${c.name} minutes per day`}
                      />
                      <span className="text-label-sm text-on-surface-variant">{max / 60}h</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <ProductivityBadge value={c.productivity} />
                      <span className="text-label-md text-on-surface-variant">
                        {isChanged
                          ? `${delta < 0 ? 'Frees' : 'Adds'} ${formatDuration(Math.abs(delta) * 7)} per week`
                          : `${c.activeDays} days with records`}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          {result && (
            <section className="rounded-xl bg-primary-fixed/40 p-6 dark:bg-surface-container-low">
              <div className="flex gap-3">
                <Icon name="lightbulb" className="text-primary" />
                <div className="space-y-2">
                  <h3 className="text-headline-sm text-on-surface">Simulation Advice</h3>
                  {result.warnings.map((w) => (
                    <p key={w} className="flex gap-1.5 text-body-md text-on-warning-container">
                      <Icon name="warning" size={18} /> {w}
                    </p>
                  ))}
                  {result.advice.map((a) => (
                    <p key={a} className="text-body-md text-on-surface-variant">
                      {a}
                    </p>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Comparison */}
        <div className="space-y-6 xl:col-span-5">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Icon name="donut_large" className="text-primary" /> Distribution Comparison
              </span>
            }
            action={b && <span className="rounded-md bg-surface-container-high px-2 py-1 text-label-sm text-on-surface-variant">{b.days}-day baseline</span>}
          >
            {result ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-surface-container-low p-4 text-center">
                    <p className="mb-2 text-title-md text-on-surface">Current actual</p>
                    <AllocationDonut rows={rows} field="currentDailySeconds" label="Recorded" />
                    <p className="mt-2 text-label-md text-on-surface-variant">
                      Productive {formatDuration(result.totals.productiveCurrentDaily)} · Distracting {formatDuration(result.totals.distractingCurrentDaily)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-primary-fixed/30 p-4 text-center ring-1 ring-primary/30">
                    <p className="mb-2 text-title-md text-primary dark:text-on-primary-fixed-variant">Proposed scenario</p>
                    <AllocationDonut rows={rows} field="proposedDailySeconds" label="Simulated" highlight />
                    <p className="mt-2 text-label-md text-on-surface-variant">
                      Productive {formatDuration(result.totals.productiveProposedDaily)} · Distracting {formatDuration(result.totals.distractingProposedDaily)}
                    </p>
                  </div>
                </div>
                <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-outline-variant/40 pt-3">
                  {rows
                    .filter((r) => r.currentDailySeconds > 0 || r.proposedDailySeconds > 0)
                    .map((r) => (
                      <li key={r.categoryId} className="flex items-center gap-1.5 text-label-md text-on-surface-variant">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: r.color }} /> {r.name}
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <Spinner />
            )}
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <Icon name="bar_chart" className="text-primary" /> Current vs Simulated
              </span>
            }
            subtitle="Hours per day for each category"
          >
            {result ? <CurrentVsSimulatedChart rows={rows} /> : <Spinner />}
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <Icon name="rocket_launch" className="text-tertiary" /> 12-Week Projection
              </span>
            }
            subtitle="Arithmetic total if this allocation were followed every day for 12 weeks"
          >
            {t && changed ? (
              <>
                <div className="rounded-xl bg-surface-container-low p-4 text-body-lg text-on-surface">
                  {rows
                    .filter((r) => Math.abs(r.delta12WeekSeconds) >= 3600)
                    .sort((x, y) => Math.abs(y.delta12WeekSeconds) - Math.abs(x.delta12WeekSeconds))
                    .slice(0, 4)
                    .map((r) => (
                      <p key={r.categoryId} className="flex items-center justify-between gap-3 py-0.5">
                        <span>{r.name}</span>
                        <strong className={`tabular-nums ${r.delta12WeekSeconds > 0 ? 'text-primary dark:text-on-primary-fixed-variant' : 'text-tertiary'}`}>
                          {r.delta12WeekSeconds > 0 ? '+' : '−'}
                          {formatDuration(Math.abs(r.delta12WeekSeconds))}
                        </strong>
                      </p>
                    ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-surface-container-low p-3">
                    <p className="text-label-sm text-on-surface-variant">Productive over 12 weeks</p>
                    <p className="text-headline-sm text-on-surface tabular-nums">{signedHours(t.productiveWeeklyChange * 12)}</p>
                  </div>
                  <div className="rounded-xl bg-surface-container-low p-3">
                    <p className="text-label-sm text-on-surface-variant">Freed over 12 weeks</p>
                    <p className="text-headline-sm text-on-surface tabular-nums">{(t.freedWeeklySeconds * 12 / 3600).toFixed(1)} hrs</p>
                  </div>
                </div>
                <Link to="/planner" className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-label-lg text-on-primary hover:bg-primary-container">
                  <Icon name="calendar_month" size={18} /> Plan these blocks in the Daily Planner
                </Link>
              </>
            ) : (
              <p className="text-body-sm text-on-surface-variant">Change at least one category to see the 12-week totals.</p>
            )}
          </Card>
        </div>
      </div>

      <Modal open={saveOpen} title="Save scenario" onClose={() => setSaveOpen(false)}>
        {saveOpen && (
          <SaveForm
            initial={name}
            onCancel={() => setSaveOpen(false)}
            onSave={async (n) => {
              const created = await simulatorApi.createScenario({ name: n, baselineDays: days, allocations })
              await scenarios.reload()
              loadScenario(created)
              setSaveOpen(false)
              setInfo(`Scenario "${created.name}" saved.`)
            }}
          />
        )}
      </Modal>
      {dialog}
    </div>
  )
}

function SaveForm({ initial, onSave, onCancel }: { initial: string; onSave: (name: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Give the scenario a name')
      return
    }
    setSaving(true)
    try {
      await onSave(name.trim())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Input label="Scenario name" id="scenario-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Balanced focus" />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" icon="save" loading={saving}>
          Save
        </Button>
      </div>
    </form>
  )
}
