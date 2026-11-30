import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { FocusStats } from '../../types'
import { formatDate, formatDuration, toHours } from '../../utils/format'
import { chartTheme } from '../charts/palette'
import { tooltipStyle } from '../charts/tooltip'

/** Design "Weekly Focus Trend": focus hours per weekday; today is highlighted. */
export function FocusWeekChart({ stats }: { stats: FocusStats }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = stats.week.map((d) => ({ date: d.date, label: formatDate(d.date, { weekday: 'short' }), hours: toHours(d.focusSeconds), sessions: d.completedSessions }))
  return (
    <div className="h-48" role="img" aria-label="Focus hours per day this week">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.35 }}
            formatter={(v, _n, item) => [`${formatDuration(Number(v) * 3600)} · ${item.payload.sessions} completed`, 'Focus']}
            {...tooltipStyle(theme)}
          />
          <Bar dataKey="hours" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} background={{ fill: theme.grid, opacity: 0.5, radius: 4 }}>
            {rows.map((r) => (
              <Cell key={r.date} fill={r.date === stats.date ? theme.other : theme.productive} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
