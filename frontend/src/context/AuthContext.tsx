import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onUnauthorized, tokenStore } from '../api/client'
import { authApi, userApi } from '../api/endpoints'
import type { AuthResponse, User } from '../types'
import { browserTimezone } from '../utils/format'

interface AuthState {
  user: User | null
  /** True until the stored token has been checked on start-up. */
  initializing: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, displayName: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (user: User) => void
  applyAuth: (auth: AuthResponse) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Only a stored token needs to be checked on start-up.
  const [initializing, setInitializing] = useState(() => !!tokenStore.get())

  const clear = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  // Called by the API client on a 401 for a stored token (expired or revoked): remember why, for the login page.
  const expire = useCallback(() => {
    tokenStore.markExpired()
    clear()
  }, [clear])

  const applyAuth = useCallback((auth: AuthResponse) => {
    tokenStore.set(auth.token)
    setUser(auth.user)
  }, [])

  useEffect(() => {
    onUnauthorized(expire)
    if (!tokenStore.get()) return () => onUnauthorized(null)
    userApi
      .me()
      .then(setUser)
      .catch(clear)
      .finally(() => setInitializing(false))
    return () => onUnauthorized(null)
  }, [clear, expire])

  const value = useMemo<AuthState>(
    () => ({
      user,
      initializing,
      setUser,
      applyAuth,
      login: async (email, password) => applyAuth(await authApi.login({ email: email.trim(), password })),
      register: async (email, password, displayName) =>
        applyAuth(
          await authApi.register({ email: email.trim(), password, displayName: displayName.trim(), timezone: browserTimezone() }),
        ),
      logout: async () => {
        try {
          await authApi.logout()
        } finally {
          clear()
        }
      },
    }),
    [user, initializing, applyAuth, clear],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
