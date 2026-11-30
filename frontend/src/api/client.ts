const TOKEN_KEY = 'wimt.token'

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors?: Record<string, string>

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

let unauthorizedHandler: (() => void) | null = null

/** Called whenever the API answers 401 for an authenticated request (expired/revoked token). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

const EXPIRED_KEY = 'wimt.sessionExpired'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
  /** Remembers (for the login page) that the last session ended because the token expired or was revoked. */
  markExpired: () => sessionStorage.setItem(EXPIRED_KEY, '1'),
  wasExpired: () => sessionStorage.getItem(EXPIRED_KEY) === '1',
  clearExpired: () => sessionStorage.removeItem(EXPIRED_KEY),
}

type Query = Record<string, string | number | undefined | null>

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams()
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  })
  const qs = params.toString()
  return `/api${path}${qs ? `?${qs}` : ''}`
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const token = tokenStore.get()
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?')
  }

  if (response.status === 401 && token) {
    unauthorizedHandler?.()
  }
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    let fieldErrors: Record<string, string> | undefined
    try {
      const data = await response.json()
      message = data.message ?? message
      fieldErrors = data.fieldErrors
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(response.status, message, fieldErrors)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}
