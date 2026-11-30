import { Component, type ReactNode } from 'react'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'

interface State {
  error: Error | null
}

/** Shows a friendly message instead of a blank screen if a page crashes while rendering. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto mt-16 max-w-md rounded-xl bg-surface-container-lowest p-8 text-center shadow-sm ring-1 ring-outline-variant/50">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-error-container text-on-error-container">
          <Icon name="error" size={26} />
        </span>
        <h1 className="text-headline-md text-on-surface">Something went wrong</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">This page could not be displayed. Your data is safe — try reloading the page.</p>
        <Button className="mt-6" icon="refresh" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>
    )
  }
}
