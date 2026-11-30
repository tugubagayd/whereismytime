interface Props {
  name: string
  size?: number
  filled?: boolean
  className?: string
}

/** Material Symbols (Outlined) icon, self-hosted via the `material-symbols` package. */
export function Icon({ name, size = 20, filled, className = '' }: Props) {
  return (
    <span className={`material-symbols-outlined shrink-0 ${filled ? 'icon-filled' : ''} ${className}`} style={{ fontSize: size }} aria-hidden>
      {name}
    </span>
  )
}

export type Tone = 'primary' | 'secondary' | 'tertiary' | 'warning' | 'error' | 'neutral'

/** Tinted square icon tile used on metric cards and insight rows. */
const toneTile: Record<Tone, string> = {
  primary: 'bg-primary-fixed/70 text-primary dark:text-on-primary-fixed-variant',
  secondary: 'bg-secondary-fixed/70 text-secondary',
  tertiary: 'bg-tertiary-fixed/60 text-tertiary',
  warning: 'bg-warning-container text-warning',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-high text-on-surface-variant',
}

export function IconTile({ name, tone = 'primary', size = 'md' }: { name: string; tone?: Tone; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-9 w-9' : 'h-8 w-8'
  return (
    <span className={`flex ${box} shrink-0 items-center justify-center rounded-lg ${toneTile[tone]}`}>
      <Icon name={name} size={size === 'lg' ? 20 : 18} />
    </span>
  )
}
