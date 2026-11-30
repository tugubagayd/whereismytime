import { fireEvent, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { jsonResponse, renderWithProviders } from '../test/utils'
import type { SimBaseline, SimResult } from '../types'
import { SimulatorPage } from './SimulatorPage'

const baseline: SimBaseline = {
  from: '2026-03-01',
  to: '2026-03-28',
  days: 28,
  activeDays: 20,
  totalDailySeconds: 10800,
  categories: [
    { categoryId: 3, name: 'Social Media', color: '#e87ba4', productivity: 'DISTRACTING', averageDailySeconds: 7200, totalSeconds: 201600, activeDays: 20 },
    { categoryId: 1, name: 'Study', color: '#eb6834', productivity: 'PRODUCTIVE', averageDailySeconds: 3600, totalSeconds: 100800, activeDays: 18 },
  ],
}

function result(socialMinutes: number): SimResult {
  const social = socialMinutes * 60
  return {
    baseline,
    rows: [
      { categoryId: 3, name: 'Social Media', color: '#e87ba4', productivity: 'DISTRACTING', currentDailySeconds: 7200, proposedDailySeconds: social, deltaDailySeconds: social - 7200, deltaWeeklySeconds: (social - 7200) * 7, deltaMonthlySeconds: (social - 7200) * 30, delta12WeekSeconds: (social - 7200) * 84 },
      { categoryId: 1, name: 'Study', color: '#eb6834', productivity: 'PRODUCTIVE', currentDailySeconds: 3600, proposedDailySeconds: 3600, deltaDailySeconds: 0, deltaWeeklySeconds: 0, deltaMonthlySeconds: 0, delta12WeekSeconds: 0 },
    ],
    totals: {
      currentDailySeconds: 10800,
      proposedDailySeconds: 3600 + social,
      productiveCurrentDaily: 3600,
      productiveProposedDaily: 3600,
      distractingCurrentDaily: 7200,
      distractingProposedDaily: social,
      neutralCurrentDaily: 0,
      neutralProposedDaily: 0,
      productiveWeeklyChange: 0,
      distractingWeeklyChange: (social - 7200) * 7,
      freedWeeklySeconds: Math.max(0, 7200 - social) * 7,
      addedWeeklySeconds: 0,
    },
    warnings: [],
    advice: ['Reducing Social Media by 1 hour a day frees 7 hours per week.'],
  }
}

describe('SimulatorPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('sends changed categories to the server and shows the returned simulation', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const u = String(url)
      if (u.startsWith('/api/simulator/baseline')) return jsonResponse(baseline)
      if (u.startsWith('/api/simulator/scenarios')) return jsonResponse([])
      const body = JSON.parse(String(init?.body))
      const social = body.allocations.find((a: { categoryId: number }) => a.categoryId === 3)
      return jsonResponse(result(social ? social.proposedMinutesPerDay : 120))
    })
    renderWithProviders(<SimulatorPage />)

    const slider = await screen.findByLabelText('Social Media minutes per day')
    fireEvent.change(slider, { target: { value: '60' } })

    await waitFor(() => expect(screen.getByText('Reducing Social Media by 1 hour a day frees 7 hours per week.')).toBeInTheDocument())
    const simulateCalls = fetchMock.mock.calls.filter(([u]) => String(u) === '/api/simulator/simulate')
    const last = JSON.parse(String(simulateCalls.at(-1)![1]?.body))
    expect(last).toEqual({ baselineDays: 28, allocations: [{ categoryId: 3, proposedMinutesPerDay: 60 }] })
    expect(screen.getByText('7.0 hrs')).toBeInTheDocument() // freed per week
  })
})
