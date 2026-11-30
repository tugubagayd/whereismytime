import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useConfirm } from './useConfirm'

function Harness() {
  const { confirm, dialog } = useConfirm()
  const [answer, setAnswer] = useState('none')
  return (
    <>
      <button onClick={async () => setAnswer(String(await confirm({ title: 'Delete task', message: 'Really?', confirmLabel: 'Delete', danger: true })))}>ask</button>
      <span data-testid="answer">{answer}</span>
      {dialog}
    </>
  )
}

describe('useConfirm', () => {
  it('resolves true on confirm and false on cancel', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByText('ask'))
    expect(screen.getByRole('dialog', { name: 'Delete task' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByTestId('answer')).toHaveTextContent('true')

    await userEvent.click(screen.getByText('ask'))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByTestId('answer')).toHaveTextContent('false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
