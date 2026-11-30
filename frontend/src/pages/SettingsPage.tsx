import { useMemo, useState, type FormEvent } from 'react'
import { tokenStore } from '../api/client'
import { categoryApi, userApi, type CategoryInput } from '../api/endpoints'
import { CATEGORY_PALETTE, nextPaletteColor } from '../components/charts/palette'
import { PageHeader } from '../components/layout/AppLayout'
import { CategoryTag, ProductivityBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Alert, Spinner } from '../components/ui/Feedback'
import { Input, Select } from '../components/ui/Field'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { Segmented } from '../components/ui/Segmented'
import { useAuth } from '../context/AuthContext'
import { useTheme, type ThemePreference } from '../context/ThemeContext'
import { errorMessage } from '../hooks/useApi'
import { useCategories } from '../hooks/useCategories'
import { useConfirm } from '../hooks/useConfirm'
import type { Category, Productivity } from '../types'
import { browserTimezone, productivityLabel } from '../utils/format'

function timezones(): string[] {
  const supported = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
  const list = supported ? supported('timeZone') : []
  return list.includes('UTC') ? list : ['UTC', ...list]
}

function ProfileCard() {
  const { user, setUser } = useAuth()
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC')
  const [goalHours, setGoalHours] = useState(String((user?.dailyGoalMinutes ?? 240) / 60))
  const [status, setStatus] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const zones = useMemo(() => timezones(), [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const minutes = Math.round(Number(goalHours) * 60)
    if (!displayName.trim() || Number.isNaN(minutes) || minutes < 0 || minutes > 1440) {
      setStatus({ kind: 'error', text: 'Enter a name and a daily goal between 0 and 24 hours.' })
      return
    }
    setSaving(true)
    try {
      setUser(await userApi.update({ displayName: displayName.trim(), timezone, dailyGoalMinutes: minutes }))
      setStatus({ kind: 'success', text: 'Profile saved.' })
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Profile" subtitle="Your timezone defines day and week boundaries in every report." action={<Icon name="person" className="text-primary" />}>
      <form onSubmit={submit} className="space-y-4">
        {status && <Alert kind={status.kind}>{status.text}</Alert>}
        <Input label="Display name" id="p-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <Input label="Email" id="p-email" value={user?.email ?? ''} disabled />
        <Select
          label="Timezone"
          id="p-tz"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          hint={timezone !== browserTimezone() ? `Your browser is in ${browserTimezone()}. Times you type are entered in browser time.` : undefined}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </Select>
        <Input
          label="Daily goal (hours of productive time)"
          id="p-goal"
          type="number"
          min={0}
          max={24}
          step={0.25}
          value={goalHours}
          onChange={(e) => setGoalHours(e.target.value)}
          hint="Only categories you mark as Productive count towards this goal."
        />
        <Button type="submit" icon="save" loading={saving}>
          Save profile
        </Button>
      </form>
    </Card>
  )
}

function PasswordCard() {
  const { applyAuth } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [status, setStatus] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next.length < 8) {
      setStatus({ kind: 'error', text: 'The new password must have at least 8 characters.' })
      return
    }
    setSaving(true)
    try {
      const auth = await userApi.changePassword({ currentPassword: current, newPassword: next })
      tokenStore.set(auth.token)
      applyAuth(auth)
      setCurrent('')
      setNext('')
      setStatus({ kind: 'success', text: 'Password changed. Other sessions have been signed out.' })
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Password" subtitle="Changing it signs out your other sessions." action={<Icon name="lock" className="text-primary" />}>
      <form onSubmit={submit} className="space-y-4">
        {status && <Alert kind={status.kind}>{status.text}</Alert>}
        <Input label="Current password" id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Input label="New password" id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters" />
        <Button type="submit" icon="key" loading={saving} disabled={!current || !next}>
          Change password
        </Button>
      </form>
    </Card>
  )
}

function AppearanceCard() {
  const { preference, setPreference } = useTheme()
  const options: ThemePreference[] = ['light', 'dark', 'system']
  return (
    <Card title="Appearance" subtitle="Light, dark, or follow your operating system." action={<Icon name="palette" className="text-primary" />}>
      <Segmented
        label="Theme"
        options={options.map((o) => ({ value: o, label: o.charAt(0).toUpperCase() + o.slice(1) }))}
        value={preference}
        onChange={(o) => setPreference(o)}
      />
    </Card>
  )
}

function CategoryForm({ category, used, onDone }: { category?: Category; used: string[]; onDone: () => void }) {
  const [form, setForm] = useState<CategoryInput>({
    name: category?.name ?? '',
    color: category?.color ?? nextPaletteColor(used),
    productivity: category?.productivity ?? 'NEUTRAL',
    archived: category?.archived ?? false,
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setError('Name is required')
      return
    }
    setSaving(true)
    try {
      if (category) await categoryApi.update(category.id, { ...form, name: form.name.trim() })
      else await categoryApi.create({ ...form, name: form.name.trim() })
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
      <Input label="Name" id="c-name" maxLength={50} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Select
        label="How do you classify this time?"
        id="c-prod"
        value={form.productivity}
        onChange={(e) => setForm({ ...form, productivity: e.target.value as Productivity })}
        hint="Used for goals and insights. The app never decides this for you."
      >
        {(['PRODUCTIVE', 'NEUTRAL', 'DISTRACTING'] as const).map((p) => (
          <option key={p} value={p}>
            {productivityLabel[p]}
          </option>
        ))}
      </Select>
      <div>
        <p className="mb-1.5 text-label-md text-on-surface-variant">Colour</p>
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_PALETTE.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setForm({ ...form, color: c })}
              className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-surface-container-lowest ${form.color.toLowerCase() === c ? 'ring-2 ring-on-surface' : ''}`}
              style={{ backgroundColor: c }}
              aria-label={`Colour ${c}`}
            />
          ))}
          <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-7 w-10 cursor-pointer rounded" aria-label="Custom colour" />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {category ? 'Save' : 'Add category'}
        </Button>
      </div>
    </form>
  )
}

function CategoriesCard() {
  const { all, loading, error, reload } = useCategories()
  const { confirm, dialog } = useConfirm()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const toggleArchive = async (c: Category) => {
    setActionError(null)
    try {
      await categoryApi.update(c.id, { name: c.name, color: c.color, productivity: c.productivity, archived: !c.archived })
      void reload()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  const remove = async (c: Category) => {
    if (!(await confirm({ title: 'Delete category', message: `Delete category "${c.name}"? Categories that are in use can only be archived.`, confirmLabel: 'Delete', danger: true }))) return
    setActionError(null)
    try {
      await categoryApi.remove(c.id)
      void reload()
    } catch (err) {
      setActionError(errorMessage(err))
    }
  }

  return (
    <Card
      title="Categories"
      subtitle="Classify each category yourself — productivity statistics rely on it."
      action={
        <Button size="sm" icon="add" onClick={() => setEditing('new')}>
          New
        </Button>
      }
    >
      {(error || actionError) && (
        <div className="mb-3">
          <Alert>{error ?? actionError}</Alert>
        </div>
      )}
      {loading && !all.length ? (
        <Spinner />
      ) : (
        <ul className="space-y-2">
          {all.map((c) => (
            <li key={c.id} className={`flex flex-wrap items-center gap-3 rounded-lg bg-surface-container-low/50 px-3 py-2.5 transition-colors hover:bg-surface-container-low ${c.archived ? 'opacity-60' : ''}`}>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <CategoryTag category={c} />
                {c.archived && <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-label-sm text-on-surface-variant">Archived</span>}
              </div>
              <ProductivityBadge value={c.productivity} />
              <div className="flex gap-0.5">
                <button onClick={() => setEditing(c)} title="Edit" aria-label={`Edit ${c.name}`} className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface">
                  <Icon name="edit" size={18} />
                </button>
                <button
                  onClick={() => void toggleArchive(c)}
                  title={c.archived ? 'Restore' : 'Archive'}
                  aria-label={`${c.archived ? 'Restore' : 'Archive'} ${c.name}`}
                  className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                >
                  <Icon name={c.archived ? 'unarchive' : 'archive'} size={18} />
                </button>
                <button onClick={() => void remove(c)} title="Delete" aria-label={`Delete ${c.name}`} className="rounded-lg p-2 text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
                  <Icon name="delete" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={editing !== null} title={editing === 'new' ? 'New category' : 'Edit category'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <CategoryForm
            category={editing === 'new' ? undefined : editing}
            used={all.map((c) => c.color)}
            onDone={() => {
              setEditing(null)
              void reload()
            }}
          />
        )}
      </Modal>
      {dialog}
    </Card>
  )
}

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" icon="settings" description="Profile, goals, categories and appearance." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <ProfileCard />
          <PasswordCard />
          <AppearanceCard />
        </div>
        <CategoriesCard />
      </div>
    </div>
  )
}
