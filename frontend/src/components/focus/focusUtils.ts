import type { FocusSession, FocusType } from '../../types'

/** Live focused seconds of a session from its timestamps (same rule as the server). */
export function liveFocused(s: FocusSession, now: number): number {
  if (s.status === 'COMPLETED' || s.status === 'INTERRUPTED') return s.focusedSeconds
  const pausedNow = s.pausedSeconds + (s.pausedAt ? (now - Date.parse(s.pausedAt)) / 1000 : 0)
  const elapsed = (now - Date.parse(s.startedAt)) / 1000 - pausedNow
  return Math.max(0, Math.min(s.plannedSeconds, elapsed))
}

export const typeLabel: Record<FocusType, string> = {
  FOCUS: 'Deep work',
  SHORT_BREAK: 'Short break',
  LONG_BREAK: 'Long break',
}

export function mmss(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Short chime via Web Audio (no audio files needed). */
export function playChime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    ;[880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = 'sine'
      const t = ctx.currentTime + i * 0.18
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.65)
    })
    setTimeout(() => void ctx.close(), 1200)
  } catch {
    /* audio not available */
  }
}
