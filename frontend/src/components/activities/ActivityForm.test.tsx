import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse } from '../../test/utils'
import type { Category } from '../../types'
import { ActivityForm } from './ActivityForm'

const categories: Category[] = [
  { id: 1, name: 'Study', color: '#2a78d6', productivity: 'PRODUCTIVE', archived: false },
  { id: 2, name: 'Old', color: '#eb6834', productivity: 'NEUTRAL', archived: true },
]

describe('ActivityForm', () => {
  afterEach(() => vi.restoreAllMocks())

  it('rejects an end time before the start time without calling the API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    render(<ActivityForm categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Activity name'), 'Reading')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    const start = screen.getByLabelText('Start')
    const end = screen.getByLabelText('End')
    await userEvent.clear(start)
    await userEvent.type(start, '2026-03-10T15:00')
    await userEvent.clear(end)
    await userEvent.type(end, '2026-03-10T14:00')
    await userEvent.click(screen.getByRole('button', { name: 'Add activity' }))

    expect(await screen.findByText('End time must be after start time')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('hides archived categories for new activities', () => {
    render(<ActivityForm categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.queryByRole('option', { name: /Old/ })).not.toBeInTheDocument()
  })

  it('submits a valid activity as ISO instants', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({}, 201))
    const onSaved = vi.fn()
    render(<ActivityForm categories={categories} onSaved={onSaved} onCancel={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Activity name'), 'Reading')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    const start = screen.getByLabelText('Start')
    const end = screen.getByLabelText('End')
    await userEvent.clear(start)
    await userEvent.type(start, '2026-03-10T13:00')
    await userEvent.clear(end)
    await userEvent.type(end, '2026-03-10T14:30')
    await userEvent.click(screen.getByRole('button', { name: 'Add activity' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(body.categoryId).toBe(1)
    expect(new Date(body.endTime).getTime() - new Date(body.startTime).getTime()).toBe(90 * 60 * 1000)
  })
})
