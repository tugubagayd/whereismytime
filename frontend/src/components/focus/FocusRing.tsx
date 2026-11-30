import type { ReactNode } from 'react'

/** Circular countdown ring; `progress` 0..1 is the elapsed share. */
export function FocusRing({ progress, tone = 'primary', children }: { progress: number; tone?: 'primary' | 'tertiary'; children: ReactNode }) {
  const r = 120
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, progress))
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="140" cy="140" r={r} fill="none" strokeWidth="10" className="stroke-primary-fixed/70 dark:stroke-surface-container-high" />
        <circle
          cx="140"
          cy="140"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          className={`transition-[stroke-dashoffset] duration-1000 ease-linear ${tone === 'tertiary' ? 'stroke-tertiary' : 'stroke-primary'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}
