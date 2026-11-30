import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { controlClass } from './styles'

interface WrapperProps {
  label: string
  id: string
  error?: string
  hint?: ReactNode
  children: ReactNode
}

function Wrapper({ label, id, error, hint, children }: WrapperProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label-md text-on-surface-variant">
        {label}
      </label>
      {children}
      {error ? <p className="mt-1 text-label-md text-error">{error}</p> : hint && <p className="mt-1 text-label-md font-normal text-on-surface-variant">{hint}</p>}
    </div>
  )
}

type Common = { label: string; id: string; error?: string; hint?: ReactNode }

const errorRing = 'border-error focus:border-error focus:ring-error/20'

export function Input({ label, id, error, hint, className = '', ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Wrapper label={label} id={id} error={error} hint={hint}>
      <input id={id} className={`${controlClass} ${error ? errorRing : ''} ${className}`} aria-invalid={!!error} {...rest} />
    </Wrapper>
  )
}

export function Select({ label, id, error, hint, className = '', children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Wrapper label={label} id={id} error={error} hint={hint}>
      <select id={id} className={`${controlClass} ${error ? errorRing : ''} ${className}`} aria-invalid={!!error} {...rest}>
        {children}
      </select>
    </Wrapper>
  )
}

export function Textarea({ label, id, error, hint, className = '', ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Wrapper label={label} id={id} error={error} hint={hint}>
      <textarea id={id} className={`${controlClass} ${className}`} aria-invalid={!!error} {...rest} />
    </Wrapper>
  )
}
