import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse, renderWithProviders } from '../../test/utils'
import { NotificationBell } from './NotificationBell'

const items = [
  { id: 7, type: 'OPEN_TASKS', title: '2 tasks left open yesterday', message: 'Move them to today.', link: '/planner', read: false, createdAt: '2026-03-10T08:00:00Z' },
  { id: 6, type: 'FOCUS_COMPLETED', title: 'Focus session completed', message: '25 minutes of focus.', link: '/focus', read: true, createdAt: '2026-03-09T20:00:00Z' },
]

describe('NotificationBell', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the unread count and marks a notification as read when opened', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) =>
      init?.method === 'PUT' ? jsonResponse(null, 204) : jsonResponse({ unreadCount: 1, items }),
    )
    renderWithProviders(<NotificationBell />)

    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' })
    await userEvent.click(bell)
    await userEvent.click(await screen.findByText('2 tasks left open yesterday'))

    await waitFor(() => expect(fetchMock.mock.calls.some(([u, i]) => u === '/api/notifications/7/read' && i?.method === 'PUT')).toBe(true))
  })
})
