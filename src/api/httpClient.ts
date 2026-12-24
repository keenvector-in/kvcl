// Shared auth/session helper for KeenPlaza's gateway (CLAUDE.md §9) — token storage and refresh
// follow docs/00_Global/frontend-auth.md exactly:
//   - access_token: in-memory only, never localStorage/sessionStorage
//   - refresh_token: sessionStorage, one login per tab; localStorage once the app calls
//     shareLoginAcrossTabs() (accepted tradeoffs, see frontend-auth.md)
//   - one in-flight refresh shared across concurrent 401s
//   - X-Tenant-ID is caller-supplied per request, never cached as "the" tenant

const REFRESH_KEY = 'keenplaza.refresh_token'
// Changes on every login (never on a refresh), so other tabs can tell the two apart.
const LOGIN_KEY = 'keenplaza.login_id'

let accessToken: string | null = null
let refreshPromise: Promise<RefreshResult> | null = null
let shared = false
const store = () => (shared ? localStorage : sessionStorage)

type RefreshResult = 'ok' | 'rejected' | 'unavailable'

// Session loss has to reach the app, not just the failing request: without this an expired
// refresh token leaves the user on a dashboard where every query fails, until they reload.
type SessionLostListener = () => void
const sessionLostListeners = new Set<SessionLostListener>()

/**
 * Called when the tokens are dropped because the session is gone (refresh rejected or missing).
 * Apps use it to show the login screen again. Returns an unsubscribe function.
 * A deliberate logout does not fire it — the app is already handling that.
 */
export function onSessionLost(listener: SessionLostListener): () => void {
  sessionLostListeners.add(listener)
  return () => sessionLostListeners.delete(listener)
}

function loseSession() {
  const had = isLoggedIn()
  clearTokens()
  if (had) sessionLostListeners.forEach((l) => l())
}

/**
 * One login for every tab of this site, kept until logout or the refresh token's expiry. Call once,
 * before the first request. Leave it out where a login must stay in its own tab (the platform console).
 */
export function shareLoginAcrossTabs() {
  if (shared) return
  shared = true
  // carry over a login made in this tab before the app shared logins
  const own = sessionStorage.getItem(REFRESH_KEY)
  if (own && !localStorage.getItem(REFRESH_KEY)) localStorage.setItem(REFRESH_KEY, own)
  sessionStorage.removeItem(REFRESH_KEY)
  // fires only for changes made by other tabs
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== localStorage) return
    if (e.key === LOGIN_KEY && e.newValue) {
      // someone logged in elsewhere, maybe as another person: start over as them
      window.location.reload()
    } else if ((e.key === REFRESH_KEY && !e.newValue) || e.key === null) {
      accessToken = null
      sessionLostListeners.forEach((l) => l())
    }
  })
}

/** Stores a fresh login. */
export function setTokens(access: string, refresh: string) {
  accessToken = access
  store().setItem(REFRESH_KEY, refresh)
  if (shared) localStorage.setItem(LOGIN_KEY, `${Date.now()}-${Math.random()}`)
}

export function clearTokens() {
  accessToken = null
  store().removeItem(REFRESH_KEY)
}

export function isLoggedIn(): boolean {
  return accessToken !== null || store().getItem(REFRESH_KEY) !== null
}

function getRefreshToken(): string | null {
  return store().getItem(REFRESH_KEY)
}

// Exposed only for the logout call, which must send the refresh token in its
// body so identity can revoke that specific session server-side.
export const getRefreshTokenForLogout = getRefreshToken

import { ApiError } from './client'

const makeApiError = (status: number, message: string, code?: string) => new ApiError(status, message, code)

export interface RequestOptions {
  method?: string
  body?: unknown
  tenantId?: string
  auth?: boolean // defaults true; set false for public endpoints (login, browse)
}

export function createHttpClient(baseUrl: string) {
  async function doFetch(path: string, opts: RequestOptions): Promise<Response> {
    // A FormData body (a file upload) must keep the browser's own multipart Content-Type, boundary and
    // all — setting it by hand produces a body the server cannot parse.
    const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
    const headers: Record<string, string> = isForm ? {} : { 'Content-Type': 'application/json' }
    if (opts.tenantId) headers['X-Tenant-ID'] = opts.tenantId
    if (opts.auth !== false && accessToken) headers['Authorization'] = `Bearer ${accessToken}`

    return fetch(baseUrl + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body)
    })
  }

  // Single-flight refresh: concurrent 401s share one refresh call instead of
  // each firing their own (frontend-auth.md's refresh-flow rule).
  // Tabs sharing a login take turns, each re-reading the token the previous one stored: identity
  // rotates it on every use and ends the session when an old one comes back.
  async function refreshAccessToken(): Promise<RefreshResult> {
    if (refreshPromise) return refreshPromise
    const run = async (): Promise<RefreshResult> => {
      const refresh = getRefreshToken()
      if (!refresh) return 'rejected'
      try {
        const res = await fetch(baseUrl + '/v1/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refresh })
        })
        // only a refusal ends the login; a server or network problem must not log every tab out
        if (!res.ok) return [400, 401, 403].includes(res.status) ? 'rejected' : 'unavailable'
        const data = await res.json()
        // logged out (or in again) while this was on its way: don't bring the old login back
        if (getRefreshToken() !== refresh) return getRefreshToken() ? 'unavailable' : 'rejected'
        accessToken = data.access_token
        store().setItem(REFRESH_KEY, data.refresh_token)
        return 'ok'
      } catch {
        return 'unavailable'
      }
    }
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
    refreshPromise = shared && locks ? locks.request('keenplaza-refresh', run) : run()
    try {
      return await refreshPromise
    } finally {
      refreshPromise = null
    }
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    // After a page load only the refresh token survives (the access token lives in memory), so
    // refresh before the first authenticated call instead of sending it bare and eating a 401.
    if (opts.auth !== false && !accessToken && getRefreshToken()) await refreshAccessToken()
    let res = await doFetch(path, opts)

    if (res.status === 401 && opts.auth !== false) {
      const refreshed = await refreshAccessToken()
      if (refreshed === 'ok') {
        res = await doFetch(path, opts)
      } else if (refreshed === 'unavailable') {
        throw makeApiError(503, 'Could not renew your login. Check your connection and try again.', 'refresh_unavailable')
      } else {
        loseSession()
        throw makeApiError(401, 'session expired, please log in again', 'session_expired')
      }
    }

    if (!res.ok) {
      let body: any = {}
      try { body = await res.json() } catch { /* non-JSON error body */ }
      throw makeApiError(res.status, body.message || res.statusText, body.code)
    }
    if (res.status === 204) return undefined as T
    return res.json()
  }

  return { request, baseUrl }
}

export type HttpClient = ReturnType<typeof createHttpClient>
