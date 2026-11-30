import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { jsonResponse } from '../../test/utils'
import type { Category } from '../../types'
import { TaskForm } from './TaskForm'

const categories: Category[] = [{ id: 7, name: 'Study', color: '#2a78d6', productivity: 'PRODUCTIVE', archived: false }]

describe('TaskForm', () => {
  afterEach(() => vi.restoreAllMocks())

  it('rejects a window that ends before it starts', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    render(<TaskForm date="2026-03-10" categories={categories} onSaved={vi.fn()} onCancel={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Task'), 'Algorithms')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '7')
    const end = screen.getByLabelText('Planned end')
    await userEvent.clear(end)
    await userEvent.type(end, '08:00')
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }))

    expect(await screen.findByText(/End must be after start/)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts the task to the plan of the given date', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({}, 201))
    const onSaved = vi.fn()
    render(<TaskForm date="2026-03-10" categories={categories} onSaved={onSaved} onCancel={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Task'), 'Algorithms')
    await userEvent.selectOptions(screen.getByLabelText('Category'), '7')
    expect(screen.getByText('Planned duration: 1h')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/plans/2026-03-10/tasks')
    expect(JSON.parse(String(init?.body))).toMatchObject({ title: 'Algorithms', categoryId: 7, plannedStart: '09:00', plannedEnd: '10:00', priority: 'MEDIUM' })
  })
})
