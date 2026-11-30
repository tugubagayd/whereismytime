import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse, renderWithProviders } from '../../test/utils'
import { SearchBox } from './SearchBox'

describe('SearchBox', () => {
  afterEach(() => vi.restoreAllMocks())

  it('searches after two characters and groups the results', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        query: 'algo',
        activities: [{ id: 1, name: 'Algorithms homework', date: '2026-03-10', categoryName: 'Study', categoryColor: '#eb6834' }],
        tasks: [{ id: 2, title: 'Algorithms exam prep', date: '2026-03-12', categoryName: 'Study', categoryColor: '#eb6834', status: 'PLANNED' }],
        categories: [],
      }),
    )
    renderWithProviders(<SearchBox />)
    const input = screen.getByLabelText('Search activities, tasks and categories')

    await userEvent.type(input, 'a')
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.type(input, 'lgo')

    expect(await screen.findByText('Algorithms homework')).toBeInTheDocument()
    expect(screen.getByText('Algorithms exam prep')).toBeInTheDocument()
    expect(screen.getByText('Planned tasks')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls.at(-1)![0])).toBe('/api/search?q=algo')
  })
})
