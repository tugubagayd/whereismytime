import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse, renderWithProviders } from '../test/utils'
import type { RecommendationOverview } from '../types'
import { RecommendationsPage } from './RecommendationsPage'

function overview(partial: Partial<RecommendationOverview> = {}): RecommendationOverview {
  return {
    from: '2026-03-01',
    to: '2026-03-28',
    activityCount: 40,
    activeDays: 12,
    enoughData: true,
    minActiveDays: 5,
    summary: { active: 1, fresh: 1, accepted: 0, dismissed: 0, potentialSecondsPerWeek: 12600, planAdherenceGoal: 80, tasksDecided: 0 },
    recommendations: [
      {
        status: 'NEW',
        recommendation: {
          key: 'DISTRACTING_OVER_PLAN:3',
          type: 'DISTRACTING_OVER_PLAN',
          priority: 'HIGH',
          tag: 'Digital Wellbeing',
          title: 'Reduce Social Media time',
          description: 'You consistently spend more time on Social Media than planned.',
          suggestion: 'Stop when the planned block ends.',
          expectedBenefit: 'About 3 hours and 30 minutes back per week',
          benefitSecondsPerWeek: 12600,
          evidence: [{ label: 'Days over plan', value: '4 / 4' }],
          action: { label: 'View plan vs reality', path: '/analytics?tab=plan' },
        },
      },
    ],
    insights: {},
    history: [],
    ...partial,
  }
}

describe('RecommendationsPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('explains when there is not enough data', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(overview({ enoughData: false, activeDays: 2, recommendations: [] })))
    renderWithProviders(<RecommendationsPage />)
    expect(await screen.findByText('Not enough data yet')).toBeInTheDocument()
    expect(screen.getByText(/you have 2/)).toBeInTheDocument()
  })

  it('shows evidence and sends the decision for the recommendation key', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) =>
      jsonResponse(init?.method === 'PUT' ? overview({ recommendations: [], history: [{ key: 'DISTRACTING_OVER_PLAN:3', title: 'Reduce Social Media time', status: 'ACCEPTED', updatedAt: '2026-03-28T10:00:00Z' }] }) : overview()),
    )
    renderWithProviders(<RecommendationsPage />)

    expect(await screen.findByText('Reduce Social Media time')).toBeInTheDocument()
    expect(screen.getByText('4 / 4')).toBeInTheDocument()
    expect(screen.getByText('3.5')).toBeInTheDocument() // potential savings in hours/week

    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/recommendations/feedback')
    expect(JSON.parse(String(init?.body))).toEqual({ key: 'DISTRACTING_OVER_PLAN:3', status: 'ACCEPTED' })
  })
})
