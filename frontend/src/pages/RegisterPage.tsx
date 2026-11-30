import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { AuthLayout } from '../components/layout/AuthLayout'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import { Input } from '../components/ui/Field'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../hooks/useApi'
import { browserTimezone } from '../utils/format'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const errs: Record<string, string> = {}
    if (!form.displayName.trim()) errs.displayName = 'Please enter your name'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Please enter a valid email'
    if (form.password.length < 8) errs.password = 'At least 8 characters'
    if (form.password !== form.confirm) errs.confirm = 'Passwords do not match'
    setFieldErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    try {
      await register(form.email, form.password, form.displayName)
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setFieldErrors(err.fieldErrors)
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start comparing your plans with reality">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input label="Name" id="displayName" autoComplete="name" value={form.displayName} onChange={set('displayName')} error={fieldErrors.displayName} />
        <Input label="Email" id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={fieldErrors.email} />
        <Input
          label="Password"
          id="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={fieldErrors.password}
          hint="At least 8 characters"
        />
        <Input
          label="Confirm password"
          id="confirm"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={set('confirm')}
          error={fieldErrors.confirm}
        />
        <p className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
          Timezone: <span className="font-medium text-on-surface">{browserTimezone()}</span> (change it later in Settings)
        </p>
        <Button type="submit" className="w-full" loading={submitting}>
          Create account
        </Button>
        <p className="text-center text-body-sm text-on-surface-variant">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
