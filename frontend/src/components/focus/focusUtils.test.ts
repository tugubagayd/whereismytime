import type { FocusSession } from '../../types'
import { liveFocused, mmss } from './focusUtils'

const base: FocusSession = {
  id: 1,
  type: 'FOCUS',
  plannedSeconds: 1500,
  startedAt: '2026-03-10T09:00:00Z',
  pausedSeconds: 0,
  focusedSeconds: 0,
  remainingSeconds: 1500,
  status: 'RUNNING',
  sessionDate: '2026-03-10',
}
const t = (iso: string) => Date.parse(iso)

describe('liveFocused', () => {
  it('counts elapsed time minus pauses', () => {
    expect(liveFocused({ ...base, pausedSeconds: 120 }, t('2026-03-10T09:10:00Z'))).toBe(480)
  })

  it('freezes while paused', () => {
    const paused = { ...base, status: 'PAUSED' as const, pausedAt: '2026-03-10T09:05:00Z' }
    expect(liveFocused(paused, t('2026-03-10T09:05:00Z'))).toBe(300)
    expect(liveFocused(paused, t('2026-03-10T09:20:00Z'))).toBe(300)
  })

  it('never exceeds the plan and uses stored values for finished sessions', () => {
    expect(liveFocused(base, t('2026-03-10T11:00:00Z'))).toBe(1500)
    expect(liveFocused({ ...base, status: 'INTERRUPTED', focusedSeconds: 700 }, t('2026-03-10T11:00:00Z'))).toBe(700)
  })
})

describe('mmss', () => {
  it('formats a countdown', () => {
    expect(mmss(1500)).toBe('25:00')
    expect(mmss(61.2)).toBe('01:02')
    expect(mmss(-3)).toBe('00:00')
  })
})
