import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { TrendPeriod } from '../../types'
import { formatDate, formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

/**
 * Single-series area line (design "Daily Productivity Trend"): average productive hours per day for each
 * week, divided by the days of the week that have already passed.
 */
export function TrendAreaChart({ periods, height = 200 }: { periods: TrendPeriod[]; height?: number }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = periods.map((p) => ({
    label: formatDate(p.start, { month: 'short', day: 'numeric' }),
    productive: toHours(p.daysElapsed ? p.productiveSeconds / p.daysElapsed : 0),
  }))
  return (
    <div style={{ height }} role="img" aria-label="Average productive hours per day, by week">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.productive} stopOpacity={0.22} />
              <stop offset="100%" stopColor={theme.productive} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={48} />
          <Tooltip formatter={(v) => [`${formatDuration(Number(v) * 3600)} / day`, 'Productive']} {...tooltipStyle(theme)} />
          <Area
            type="monotone"
            dataKey="productive"
            stroke={theme.productive}
            strokeWidth={2}
            fill="url(#trendFill)"
            dot={{ r: 4, fill: theme.surface, stroke: theme.productive, strokeWidth: 2 }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
