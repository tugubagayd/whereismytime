import { useState, type FormEvent } from 'react'
import { activityApi } from '../../api/endpoints'
import { errorMessage } from '../../hooks/useApi'
import { useNow } from '../../hooks/useNow'
import type { Activity, Category } from '../../types'
import { formatClock, formatTime } from '../../utils/format'
import { CategoryPill } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Feedback'
import { Input, Select } from '../ui/Field'
import { Icon } from '../ui/Icon'

interface Props {
  running: Activity | undefined
  categories: Category[]
  onChange: () => void
}

export function TimerPanel({ running, categories, onChange }: Props) {
  const now = useNow(!!running)
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !categoryId) return
    setBusy(true)
    setError(null)
    try {
      await activityApi.startTimer({ name: name.trim(), categoryId: Number(categoryId) })
      setName('')
      onChange()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const stop = async () => {
    setBusy(true)
    setError(null)
    try {
      await activityApi.stopTimer()
      onChange()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="relative overflow-clip rounded-xl bg-surface-container-lowest p-6 shadow-sm dark:ring-1 dark:ring-outline-variant">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary-fixed/30 via-transparent to-secondary-fixed/20" aria-hidden />
      <div className="relative">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${running ? 'animate-pulse bg-primary' : 'bg-outline'}`} />
            <span className={`text-label-md tracking-wider uppercase ${running ? 'text-primary' : 'text-on-surface-variant'}`}>
              {running ? 'In progress' : 'Timer'}
            </span>
          </div>
          <span className="text-label-sm text-on-surface-variant">Only one timer can run at a time</span>
        </div>
        {error && (
          <div className="mb-4">
            <Alert>{error}</Alert>
          </div>
        )}
        {running ? (
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="min-w-0">
              <p className="text-headline-md text-on-surface">{running.name}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-body-sm text-on-surface-variant">
                <CategoryPill category={running.category} />
                <span className="inline-flex items-center gap-1">
                  <Icon name="schedule" size={16} /> started {formatTime(running.startTime)}
                </span>
                {running.plannedTaskTitle && (
                  <span className="inline-flex items-center gap-1">
                    <Icon name="link" size={16} /> {running.plannedTaskTitle}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-5">
              <span className="font-mono text-[40px] leading-none font-semibold tracking-tight text-on-surface tabular-nums" aria-label="Elapsed time">
                {formatClock((now - new Date(running.startTime).getTime()) / 1000)}
              </span>
              <Button variant="danger" icon="stop" iconClassName="icon-filled" onClick={stop} loading={busy}>
                Stop
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={start} className="grid gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
            <Input label="What are you working on?" id="timer-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Algorithms homework" />
            <Select label="Category" id="timer-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Button type="submit" icon="play_arrow" iconClassName="icon-filled" loading={busy} disabled={!name.trim() || !categoryId}>
              Start
            </Button>
          </form>
        )}
      </div>
    </section>
  )
}
