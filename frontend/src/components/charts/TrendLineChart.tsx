import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { Granularity, TrendPeriod } from '../../types'
import { formatDate, formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

const names: Record<string, string> = { tracked: 'Tracked', productive: 'Productive', planned: 'Planned' }

/**
 * Average hours per day for each week/month. Averages (not totals) keep the period in progress
 * comparable: everything is divided by the days of the period that have already passed.
 */
export function TrendLineChart({ periods, granularity, height = 260 }: { periods: TrendPeriod[]; granularity: Granularity; height?: number }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = periods.map((p) => ({
    label: granularity === 'WEEK' ? formatDate(p.start, { month: 'short', day: 'numeric' }) : formatDate(p.start, { month: 'short', year: '2-digit' }),
    tracked: toHours(p.daysElapsed ? p.trackedSeconds / p.daysElapsed : 0),
    productive: toHours(p.daysElapsed ? p.productiveSeconds / p.daysElapsed : 0),
    planned: toHours(p.daysElapsed ? p.plannedElapsedSeconds / p.daysElapsed : 0),
  }))
  return (
    <div style={{ height }} role="img" aria-label={`${granularity === 'WEEK' ? 'Weekly' : 'Monthly'} trend of average daily tracked, productive and planned hours`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis dataKey="label" tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: theme.axis, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={56} />
          <Tooltip formatter={(v, n) => [formatDuration(Number(v) * 3600), names[String(n)]]} {...tooltipStyle(theme)} />
          <Legend formatter={(v) => names[v]} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="plainline" />
          <Line type="linear" dataKey="tracked" stroke={theme.series[0]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line type="linear" dataKey="productive" stroke={theme.series[2]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line type="linear" dataKey="planned" stroke={theme.series[1]} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
