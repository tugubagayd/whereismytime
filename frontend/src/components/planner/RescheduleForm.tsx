import { useState, type FormEvent } from 'react'
import { plannerApi } from '../../api/endpoints'
import { errorMessage } from '../../hooks/useApi'
import type { Task } from '../../types'
import { addDays, hhmm } from '../../utils/format'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Feedback'
import { Input } from '../ui/Field'

export function RescheduleForm({ task, today, onDone, onCancel }: { task: Task; today: string; onDone: () => void; onCancel: () => void }) {
  const [date, setDate] = useState(task.date < today ? today : addDays(task.date, 1))
  const [start, setStart] = useState(hhmm(task.plannedStart))
  const [end, setEnd] = useState(hhmm(task.plannedEnd))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await plannerApi.reschedule(task.id, date, start, end)
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <p className="text-body-md text-on-surface-variant">
        Move <strong className="text-on-surface">{task.title}</strong> to another day. Moving it later counts as a postponement in your analytics.
      </p>
      <Input label="New date" id="r-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Start" id="r-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <Input label="End" id="r-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!date || date === task.date}>
          Reschedule
        </Button>
      </div>
    </form>
  )
}
