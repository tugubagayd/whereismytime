import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { CategoryComparison } from '../../types'
import { formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

/** Grouped bars per category: planned (due) time next to actual time, in hours. */
export function PlanActualChart({ data, height = 260 }: { data: CategoryComparison[]; height?: number }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = data
    .filter((c) => c.dueSeconds > 0 || c.actualSeconds > 0)
    .map((c) => ({ name: c.name, planned: toHours(c.dueSeconds), actual: toHours(c.actualSeconds) }))
  return (
    <div style={{ height }} role="img" aria-label="Planned versus actual time per category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis dataKey="name" tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={56} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.4 }}
            formatter={(v, n) => [formatDuration(Number(v) * 3600), n === 'planned' ? 'Planned' : 'Actual']}
            {...tooltipStyle(theme)}
          />
          <Legend formatter={(v) => (v === 'planned' ? 'Planned' : 'Actual')} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" iconSize={8} />
          <Bar dataKey="planned" fill={theme.planned} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="actual" fill={theme.productive} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
