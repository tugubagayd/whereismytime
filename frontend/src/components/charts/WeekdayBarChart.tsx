import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { AnalyticsSummary } from '../../types'
import { formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

/** Average tracked hours per weekday (days without records count as zero). */
export function WeekdayBarChart({ data }: { data: AnalyticsSummary['weekdays'] }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = data.map((d) => ({
    label: d.dayOfWeek.charAt(0) + d.dayOfWeek.slice(1, 3).toLowerCase(),
    hours: toHours(d.averageSeconds),
    occurrences: d.occurrences,
  }))
  return (
    <div className="h-56" role="img" aria-label="Average tracked time per weekday">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={56} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.4 }}
            formatter={(v, _n, item) => [`${formatDuration(Number(v) * 3600)} (avg of ${item.payload.occurrences} days)`, 'Average']}
            {...tooltipStyle(theme)}
          />
          <Bar dataKey="hours" fill={theme.productive} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
