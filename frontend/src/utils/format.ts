/** 5400 -> "1h 30m", 59 -> "59s", 0 -> "0m" */
export function formatDuration(totalSeconds: number | undefined | null): string {
  const s = Math.max(0, Math.round(totalSeconds ?? 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h === 0 && m === 0) return s > 0 ? `${s}s` : '0m'
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/** Stopwatch format: 3725 -> "01:02:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

/** Axis tick for hour values: 3 -> "3h", 0.75 -> "45m", 2.5 -> "2h 30m". */
export function hoursTick(value: number): string {
  return Number.isInteger(value) ? `${value}h` : formatDuration(value * 3600)
}

export function toHours(seconds: number): number {
  return Math.round((seconds / 3600) * 100) / 100
}

/** ISO instant -> value for <input type="datetime-local"> in the browser's timezone. */
export function toLocalInput(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** <input type="datetime-local"> value (browser timezone) -> ISO instant. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString()
}

/** Local YYYY-MM-DD for a Date (browser timezone). */
export function isoDate(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return isoDate(new Date(y, m - 1, d + days))
}

/** The UI is in English, so dates and times use one fixed locale instead of the browser's. */
export const LOCALE = 'en-US'

export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, opts)
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })
}

/** "09:00:00" -> "09:00 AM" (design shows 12-hour times). */
export function formatClockTime(time: string): string {
  const [h, m] = time.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })
}

/** "YYYY-MM-DD" of the given moment in an IANA timezone (e.g. the user's profile timezone). */
export function todayIn(timezone: string, ms: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))
}

/** "Demo Student" -> "DS" */
export function initials(name?: string): string {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export const productivityLabel: Record<string, string> = {
  PRODUCTIVE: 'Productive',
  NEUTRAL: 'Neutral',
  DISTRACTING: 'Distracting',
}

/** "09:00:00" -> "09:00" */
export function hhmm(time: string): string {
  return time.slice(0, 5)
}

/** ISO date of the Monday of the week containing `date` (ISO weeks). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const js = new Date(y, m - 1, d)
  const offset = (js.getDay() + 6) % 7
  return addDays(date, -offset)
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`
}

/** Signed duration, e.g. -5400 -> "−1h 30m", 900 -> "+15m". */
export function formatSignedDuration(seconds: number): string {
  if (Math.abs(seconds) < 60) return '±0m'
  return `${seconds > 0 ? '+' : '−'}${formatDuration(Math.abs(seconds))}`
}

export const priorityLabel: Record<string, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }

export const statusLabel: Record<string, string> = {
  ON_TRACK: 'On track',
  OVER_PLAN: 'Over plan',
  UNDER_PLAN: 'Under plan',
  NOT_STARTED: 'Not started',
  UNPLANNED: 'Unplanned',
  UPCOMING: 'Upcoming',
}
