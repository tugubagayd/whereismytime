import { useState, type FormEvent } from 'react'
import { focusApi } from '../../api/endpoints'
import { errorMessage } from '../../hooks/useApi'
import type { FocusSettings } from '../../types'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Feedback'
import { Input } from '../ui/Field'

const limits: Record<keyof FocusSettings, [number, number, string]> = {
  focusMinutes: [5, 180, 'Focus (minutes)'],
  shortBreakMinutes: [1, 60, 'Short break (minutes)'],
  longBreakMinutes: [1, 90, 'Long break (minutes)'],
  cycles: [1, 12, 'Focus sessions per set'],
  dailyFocusGoalMinutes: [0, 1440, 'Daily focus goal (minutes)'],
}

export function FocusSettingsForm({ settings, onSaved, onCancel }: { settings: FocusSettings; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<Record<keyof FocusSettings, string>>(
    Object.fromEntries(Object.entries(settings).map(([k, v]) => [k, String(v)])) as Record<keyof FocusSettings, string>,
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const values = {} as FocusSettings
    for (const key of Object.keys(limits) as (keyof FocusSettings)[]) {
      const [min, max, label] = limits[key]
      const n = Number(form[key])
      if (!Number.isInteger(n) || n < min || n > max) {
        setError(`${label} must be a whole number between ${min} and ${max}.`)
        return
      }
      values[key] = n
    }
    setSaving(true)
    setError(null)
    try {
      await focusApi.updateSettings(values)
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
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(limits) as (keyof FocusSettings)[]).map((key) => (
          <Input
            key={key}
            id={`fs-${key}`}
            label={limits[key][2]}
            type="number"
            min={limits[key][0]}
            max={limits[key][1]}
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        ))}
      </div>
      <p className="text-body-sm text-on-surface-variant">After the last focus session of a set, the next break is a long break.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" icon="save" loading={saving}>
          Save intervals
        </Button>
      </div>
    </form>
  )
}
