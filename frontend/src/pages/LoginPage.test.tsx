import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse, renderWithProviders } from '../test/utils'
import { LoginPage } from './LoginPage'

describe('LoginPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores the token after a successful login', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        token: 'jwt-token',
        expiresAt: '2030-01-01T00:00:00Z',
        user: { id: 1, email: 'a@b.co', displayName: 'Ada', timezone: 'UTC', dailyGoalMinutes: 240, createdAt: '' },
      }),
    )
    renderWithProviders(<LoginPage />, '/login')

    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co')
    await userEvent.type(screen.getByLabelText('Password'), 'password123')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(localStorage.getItem('wimt.token')).toBe('jwt-token'))
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/login')
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@b.co', password: 'password123' })
  })

  it('shows the server error message on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ status: 401, message: 'Invalid email or password' }, 401))
    renderWithProviders(<LoginPage />, '/login')

    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(localStorage.getItem('wimt.token')).toBeNull()
  })
})
