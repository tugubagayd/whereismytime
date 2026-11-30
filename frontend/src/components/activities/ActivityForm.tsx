import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { activityApi, type ActivityInput } from '../../api/endpoints'
import { errorMessage } from '../../hooks/useApi'
import type { Activity, Category } from '../../types'
import { formatDuration, fromLocalInput, toLocalInput } from '../../utils/format'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Feedback'
import { Input, Select, Textarea } from '../ui/Field'

interface Props {
  activity?: Activity
  categories: Category[]
  onSaved: () => void
  onCancel: () => void
}

export function ActivityForm({ activity, categories, onSaved, onCancel }: Props) {
  const [name, setName] = useState(activity?.name ?? '')
  const [categoryId, setCategoryId] = useState(activity ? String(activity.category.id) : '')
  const [description, setDescription] = useState(activity?.description ?? '')
  // New activities default to the last hour.
  const [start, setStart] = useState(() => toLocalInput(activity?.startTime ?? new Date(Date.now() - 60 * 60 * 1000)))
  const [end, setEnd] = useState(() => (activity?.running ? '' : toLocalInput(activity?.endTime ?? new Date())))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isRunning = !!activity?.running
  // Archived categories stay selectable only for the record that already uses them.
  const options = categories.filter((c) => !c.archived || c.id === activity?.category.id)
  const previewSeconds = start && end ? (new Date(end).getTime() - new Date(start).getTime()) / 1000 : 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Name is required'
    if (!categoryId) errs.categoryId = 'Choose a category'
    if (!start) errs.startTime = 'Start time is required'
    if (!isRunning) {
      if (!end) errs.endTime = 'End time is required'
      else if (previewSeconds <= 0) errs.endTime = 'End time must be after start time'
      else if (previewSeconds > 24 * 3600) errs.endTime = 'An activity cannot be longer than 24 hours'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    const payload: ActivityInput = {
      name: name.trim(),
      categoryId: Number(categoryId),
      description: description.trim() || undefined,
      startTime: fromLocalInput(start),
      endTime: isRunning ? null : fromLocalInput(end),
      // Keep an existing link to a planned task when editing.
      plannedTaskId: activity?.plannedTaskId ?? null,
    }
    setSaving(true)
    setError(null)
    try {
      if (activity) await activityApi.update(activity.id, payload)
      else await activityApi.create(payload)
      onSaved()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors)
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <Input label="Activity name" id="act-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <Select label="Category" id="act-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} error={errors.categoryId}>
        <option value="">Select…</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.archived ? ' (archived)' : ''}
          </option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Start" id="act-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} error={errors.startTime} />
        {isRunning ? (
          <div className="text-body-sm text-on-surface-variant sm:pt-7">This timer is still running. Stop it from the timer panel.</div>
        ) : (
          <Input
            label="End"
            id="act-end"
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            error={errors.endTime}
            hint={previewSeconds > 0 ? `Duration: ${formatDuration(previewSeconds)}` : undefined}
          />
        )}
      </div>
      {activity?.plannedTaskTitle && <p className="text-body-sm text-on-surface-variant">Linked to planned task: {activity.plannedTaskTitle}</p>}
      <Textarea label="Description (optional)" id="act-desc" rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {activity ? 'Save changes' : 'Add activity'}
        </Button>
      </div>
    </form>
  )
}
