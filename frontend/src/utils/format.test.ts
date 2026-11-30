import { addDays, formatClock, formatDuration, fromLocalInput, toLocalInput } from './format'

describe('formatDuration', () => {
  it.each([
    [0, '0m'],
    [45, '45s'],
    [60, '1m'],
    [3600, '1h'],
    [5400, '1h 30m'],
    [6300, '1h 45m'],
  ])('%i seconds -> %s', (input, expected) => {
    expect(formatDuration(input)).toBe(expected)
  })

  it('treats missing values as zero', () => {
    expect(formatDuration(undefined)).toBe('0m')
  })
})

describe('formatClock', () => {
  it('formats as hh:mm:ss', () => {
    expect(formatClock(3725)).toBe('01:02:05')
    expect(formatClock(-5)).toBe('00:00:00')
  })
})

describe('date helpers', () => {
  it('round-trips datetime-local values', () => {
    const value = '2026-03-10T14:30'
    expect(toLocalInput(fromLocalInput(value))).toBe(value)
  })

  it('adds days across month boundaries', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

import { formatSignedDuration, weekStart } from './format'

describe('week and sign helpers', () => {
  it('finds the ISO Monday', () => {
    expect(weekStart('2026-03-12')).toBe('2026-03-09') // Thursday
    expect(weekStart('2026-03-15')).toBe('2026-03-09') // Sunday belongs to the same ISO week
    expect(weekStart('2026-03-09')).toBe('2026-03-09')
  })

  it('formats signed differences', () => {
    expect(formatSignedDuration(-5400)).toBe('−1h 30m')
    expect(formatSignedDuration(900)).toBe('+15m')
    expect(formatSignedDuration(20)).toBe('±0m')
  })
})
