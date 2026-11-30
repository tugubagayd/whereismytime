import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import type { SimRow } from '../../types'
import { formatDuration, hoursTick, toHours } from '../../utils/format'
import { chartTheme } from '../charts/palette'
import { tooltipStyle } from '../charts/tooltip'

/** Small donut of a daily allocation, total in the centre. */
export function AllocationDonut({ rows, field, label, highlight }: { rows: SimRow[]; field: 'currentDailySeconds' | 'proposedDailySeconds'; label: string; highlight?: boolean }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const data = rows.filter((r) => r[field] > 0).map((r) => ({ name: r.name, value: r[field], color: r.color }))
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="relative mx-auto h-36 w-36" role="img" aria-label={`${label} allocation`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data.length ? data : [{ name: 'None', value: 1, color: theme.grid }]} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="100%" startAngle={90} endAngle={-270} stroke={theme.surface} strokeWidth={2} isAnimationActive={false}>
            {(data.length ? data : [{ color: theme.grid }]).map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          {data.length > 0 && <Tooltip formatter={(v, n) => [`${formatDuration(Number(v))} / day`, String(n)]} {...tooltipStyle(theme)} />}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-headline-sm tabular-nums ${highlight ? 'text-primary dark:text-on-primary-fixed-variant' : 'text-on-surface'}`}>{toHours(total).toFixed(1)}h</span>
        <span className="text-label-sm text-on-surface-variant">{label}</span>
      </div>
    </div>
  )
}

/** Grouped bars per category: current average vs simulated, hours per day. */
export function CurrentVsSimulatedChart({ rows }: { rows: SimRow[] }) {
  const theme = chartTheme(useTheme().resolved === 'dark')
  const data = rows
    .filter((r) => r.currentDailySeconds > 0 || r.proposedDailySeconds > 0)
    .map((r) => ({ name: r.name, current: toHours(r.currentDailySeconds), simulated: toHours(r.proposedDailySeconds) }))
  return (
    <div className="h-64" role="img" aria-label="Current versus simulated hours per day by category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
          <XAxis dataKey="name" tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={{ fill: theme.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={hoursTick} width={48} />
          <Tooltip cursor={{ fill: theme.grid, opacity: 0.35 }} formatter={(v, n) => [`${formatDuration(Number(v) * 3600)} / day`, n === 'current' ? 'Current' : 'Simulated']} {...tooltipStyle(theme)} />
          <Legend formatter={(v) => (v === 'current' ? 'Current' : 'Simulated')} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" iconSize={8} />
          <Bar dataKey="current" fill={theme.planned} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          <Bar dataKey="simulated" fill={theme.productive} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
