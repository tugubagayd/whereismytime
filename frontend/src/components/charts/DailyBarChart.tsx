import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { DayTotal } from '../../types'
import { formatDate, formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from './palette'
import { tooltipStyle } from './tooltip'

/** Legend rendered in the card header, matching the design. */
export function DailyBarLegend() {
  const theme = chartTheme(useTheme().resolved === 'dark')
  return (
    <div className="flex items-center gap-4">
      <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: theme.productive }} /> Productive
      </span>
      <span className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: theme.other }} /> Other
      </span>
    </div>
  )
}

/** Stacked bars per day: productive time (bottom) and all other tracked time (top), in hours. */
export function DailyBarChart({ data, highlight, height = 240 }: { data: DayTotal[]; highlight?: string; height?: number }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const rows = data.map((d) => ({
    date: d.date,
    label: formatDate(d.date, { weekday: 'short' }),
    productive: toHours(d.productiveSeconds),
    other: toHours(d.seconds - d.productiveSeconds),
  }))
  return (
    <div style={{ height }} role="img" aria-label="Tracked hours per day, productive versus other">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            tick={(props) => {
              const { x, y, payload, index } = props as { x: number; y: number; payload: { value: string }; index: number }
              const active = rows[index]?.date === highlight
              return (
                <text x={x} y={y + 12} textAnchor="middle" fontSize={11} fontWeight={active ? 600 : 500} fill={active ? theme.productive : theme.axis}>
                  {payload.value}
                </text>
              )
            }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={48} />
          <Tooltip
            cursor={{ fill: theme.grid, opacity: 0.35 }}
            formatter={(value, name) => [formatDuration(Number(value) * 3600), name === 'productive' ? 'Productive' : 'Other']}
            {...tooltipStyle(theme)}
          />
          <Bar dataKey="productive" stackId="t" fill={theme.productive} stroke={theme.surface} strokeWidth={2} maxBarSize={36} isAnimationActive={false} />
          <Bar dataKey="other" stackId="t" fill={theme.other} stroke={theme.surface} strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
