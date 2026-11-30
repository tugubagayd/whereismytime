import { useCallback, useEffect, useState, type DependencyList } from 'react'
import { ApiError } from '../api/client'

export interface ApiState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  reload: () => Promise<void>
}

interface Result<T> {
  data?: T
  error: string | null
  /** The request this result belongs to; `loading` is true until it matches the current request. */
  requestKey: string | null
}

/**
 * Runs an API call whenever the values in `deps` change and exposes data / error / loading plus a manual
 * reload. Requests are identified by the serialized deps, so a late response for an old request is ignored.
 */
export function useApi<T>(fn: () => Promise<T>, deps: DependencyList): ApiState<T> {
  const [nonce, setNonce] = useState(0)
  const [result, setResult] = useState<Result<T>>({ error: null, requestKey: null })
  const requestKey = `${JSON.stringify(deps)}#${nonce}`

  useEffect(() => {
    let cancelled = false
    fn().then(
      (data) => !cancelled && setResult({ data, error: null, requestKey }),
      (e) => !cancelled && setResult((r) => ({ ...r, error: errorMessage(e), requestKey })),
    )
    return () => {
      cancelled = true
    }
    // Intentional: `fn` is a new closure on every render, so the request is keyed by the values in `deps`
    // (`requestKey`) instead of by the function identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const reload = useCallback(async () => setNonce((n) => n + 1), [])

  return { data: result.data, error: result.error, loading: result.requestKey !== requestKey, reload }
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message
  if (e instanceof Error) return e.message
  return 'Something went wrong'
}
