import type { ReactNode } from 'react'

interface Props {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** Elevated white surface: 12px radius, ambient shadow, 24px padding. */
export function Card({ title, subtitle, action, className = '', children }: Props) {
  return (
    <section className={`rounded-xl bg-surface-container-lowest p-6 shadow-sm dark:ring-1 dark:ring-outline-variant ${className}`}>
      {(title || action) && (
        <header className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-headline-sm text-on-surface">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-body-sm text-on-surface-variant">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
