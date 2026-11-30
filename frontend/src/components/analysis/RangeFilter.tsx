import type { Category } from '../../types'
import { addDays, monthStart, weekStart } from '../../utils/format'
import { compactControlClass } from '../ui/styles'
import { Icon } from '../ui/Icon'
import { Segmented } from '../ui/Segmented'

export interface Range {
  from: string
  to: string
}

function presets(today: string): { label: string; range: Range }[] {
  return [
    { label: 'Today', range: { from: today, to: today } },
    { label: 'This week', range: { from: weekStart(today), to: today } },
    { label: 'Last 7 days', range: { from: addDays(today, -6), to: today } },
    { label: 'This month', range: { from: monthStart(today), to: today } },
    { label: 'Last 30 days', range: { from: addDays(today, -29), to: today } },
  ]
}

interface Props {
  today: string
  value: Range
  onChange: (r: Range) => void
  categories?: Category[]
  categoryId?: string
  onCategoryChange?: (id: string) => void
}

/** One row of filters above the charts: presets, custom range and an optional category. */
export function RangeFilter({ today, value, onChange, categories, categoryId, onCategoryChange }: Props) {
  const options = presets(today)
  const active = options.find((p) => p.range.from === value.from && p.range.to === value.to)?.label ?? null
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented
        label="Date range"
        options={options.map((p) => ({ value: p.label, label: p.label }))}
        value={active}
        onChange={(label) => onChange(options.find((p) => p.label === label)!.range)}
      />
      <div className="flex items-center gap-2">
        <Icon name="date_range" size={18} className="text-on-surface-variant" />
        <input type="date" aria-label="From" className={compactControlClass} value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} />
        <span className="text-label-sm text-on-surface-variant">to</span>
        <input type="date" aria-label="To" className={compactControlClass} value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
      </div>
      {categories && onCategoryChange && (
        <select aria-label="Category" className={compactControlClass} value={categoryId} onChange={(e) => onCategoryChange(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
