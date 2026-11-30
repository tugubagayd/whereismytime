import { useState, type FormEvent } from 'react'
import { plannerApi, type TaskInput } from '../../api/endpoints'
import { errorMessage } from '../../hooks/useApi'
import type { Category, Priority, Task } from '../../types'
import { formatDuration, hhmm } from '../../utils/format'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Feedback'
import { Input, Select, Textarea } from '../ui/Field'

interface Props {
  date: string
  task?: Task
  categories: Category[]
  onSaved: () => void
  onCancel: () => void
}

function minutesBetween(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return eh * 60 + em - (sh * 60 + sm)
}

export function TaskForm({ date, task, categories, onSaved, onCancel }: Props) {
  const [form, setForm] = useState<TaskInput>({
    title: task?.title ?? '',
    categoryId: task?.category.id ?? 0,
    description: task?.description ?? '',
    plannedStart: task ? hhmm(task.plannedStart) : '09:00',
    plannedEnd: task ? hhmm(task.plannedEnd) : '10:00',
    priority: task?.priority ?? 'MEDIUM',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const options = categories.filter((c) => !c.archived || c.id === task?.category.id)
  const minutes = form.plannedStart && form.plannedEnd ? minutesBetween(form.plannedStart, form.plannedEnd) : 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!form.title.trim()) errs.title = 'Title is required'
    if (!form.categoryId) errs.categoryId = 'Choose a category'
    if (minutes <= 0) errs.plannedEnd = 'End must be after start (tasks cannot cross midnight)'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    setError(null)
    const payload = { ...form, title: form.title.trim(), description: form.description?.trim() || undefined }
    try {
      if (task) await plannerApi.updateTask(task.id, payload)
      else await plannerApi.createTask(date, payload)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <Input label="Task" id="t-title" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Category"
          id="t-category"
          value={form.categoryId || ''}
          onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
          error={errors.categoryId}
        >
          <option value="">Select…</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select label="Priority" id="t-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Planned start" id="t-start" type="time" value={form.plannedStart} onChange={(e) => setForm({ ...form, plannedStart: e.target.value })} />
        <Input
          label="Planned end"
          id="t-end"
          type="time"
          value={form.plannedEnd}
          onChange={(e) => setForm({ ...form, plannedEnd: e.target.value })}
          error={errors.plannedEnd}
          hint={minutes > 0 ? `Planned duration: ${formatDuration(minutes * 60)}` : undefined}
        />
      </div>
      <Textarea label="Notes (optional)" id="t-desc" rows={2} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {task ? 'Save task' : 'Add task'}
        </Button>
      </div>
    </form>
  )
}
