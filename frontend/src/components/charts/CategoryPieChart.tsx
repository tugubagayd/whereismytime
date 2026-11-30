import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { CategorySlice } from '../../types'
import { formatDuration, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

/**
 * Donut of time per category with the total in the centre and a legend (name, share, duration) beside it,
 * so identity never depends on colour alone. Category colours are the user's own.
 */
export function CategoryPieChart({ data, totalLabel = 'Total' }: { data: CategorySlice[]; totalLabel?: string }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const total = data.reduce((s, d) => s + d.seconds, 0)
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0" role="img" aria-label="Time distribution by category">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="seconds"
              nameKey="name"
              innerRadius="68%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke={theme.surface}
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.categoryId} fill={d.color} />
              ))}
            </Pie>
            <Tooltip formatter={(value, name) => [formatDuration(Number(value)), String(name)]} {...tooltipStyle(theme)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-headline-md text-on-surface tabular-nums">{toHours(total).toFixed(1)}h</span>
          <span className="text-label-sm text-on-surface-variant">{totalLabel}</span>
        </div>
      </div>
      <ul className="w-full flex-1 space-y-2.5">
        {data.map((d) => (
          <li key={d.categoryId} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="flex-1 truncate text-body-sm text-on-surface">{d.name}</span>
            <span className="w-16 text-right text-label-sm whitespace-nowrap text-on-surface-variant tabular-nums">{formatDuration(d.seconds)}</span>
            <span className="w-11 text-right text-label-md text-on-surface tabular-nums">{Math.round(d.percent)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
