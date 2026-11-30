import type { ButtonHTMLAttributes } from 'react'
import { Icon } from './Icon'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'tonal'
type Size = 'sm' | 'md'

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary shadow-sm hover:bg-primary-container focus-visible:outline-primary',
  secondary:
    'bg-surface-container-lowest text-on-surface shadow-sm ring-1 ring-inset ring-outline-variant/60 hover:bg-surface-container-low focus-visible:outline-primary',
  tonal: 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest focus-visible:outline-primary',
  ghost: 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-primary',
  danger: 'bg-error text-on-error shadow-sm hover:opacity-90 focus-visible:outline-error',
}

const sizes: Record<Size, string> = {
  sm: 'px-2.5 py-1.5 text-label-md',
  md: 'px-4 py-2 text-label-lg',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  /** Material Symbols icon name shown before the label. */
  icon?: string
  iconClassName?: string
}

export function Button({ variant = 'primary', size = 'md', loading, icon, iconClassName = '', className = '', disabled, children, ...rest }: Props) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} className={iconClassName} />
      )}
      {children}
    </button>
  )
}
