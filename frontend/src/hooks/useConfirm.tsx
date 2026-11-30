import { useCallback, useState } from 'react'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'

interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
}

/**
 * Promise-based confirmation dialog in the design system (replaces window.confirm).
 * Usage: `const { confirm, dialog } = useConfirm()`, render `{dialog}`, then `if (await confirm({...}))`.
 */
export function useConfirm() {
  const [request, setRequest] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })), [])

  const answer = (ok: boolean) => {
    request?.resolve(ok)
    setRequest(null)
  }

  const dialog = (
    <Modal open={request !== null} title={request?.title ?? ''} onClose={() => answer(false)}>
      <p className="text-body-md text-on-surface-variant">{request?.message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => answer(false)}>
          Cancel
        </Button>
        <Button variant={request?.danger ? 'danger' : 'primary'} onClick={() => answer(true)} autoFocus>
          {request?.confirmLabel ?? 'Confirm'}
        </Button>
      </div>
    </Modal>
  )

  return { confirm, dialog }
}
