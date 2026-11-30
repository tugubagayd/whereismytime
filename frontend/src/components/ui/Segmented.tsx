interface Option<T extends string> {
  value: T
  label: string
}

/** Segmented control (design: tinted track, white active segment with primary text). */
export function Segmented<T extends string>({ options, value, onChange, label, role = 'radiogroup' }: { options: Option<T>[]; value: T | null; onChange: (v: T) => void; label: string; role?: 'radiogroup' | 'tablist' }) {
  return (
    <div className="inline-flex flex-wrap gap-0.5 rounded-lg bg-surface-container-high p-1" role={role} aria-label={label}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role={role === 'tablist' ? 'tab' : 'radio'}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-checked={role === 'radiogroup' ? active : undefined}
            onClick={() => onChange(o.value)}
            className={`rounded-md px-3 py-1.5 text-label-lg transition-colors ${
              active ? 'bg-surface-container-lowest text-primary shadow-sm dark:text-on-primary-fixed-variant' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
