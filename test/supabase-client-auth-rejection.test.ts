import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthClient, isAuthError, type Session, type SupabaseClient } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

// Runs the client plugin against the real auth client of `@supabase/supabase-js` (`useSsrCookies: false`, the setup
// from nuxt-modules/supabase#669), with a storage adapter that can be full and a stubbed Auth server.

// auth-js does not catch a failed session load when it emits INITIAL_SESSION to a new auth listener, so a rejecting
// getSession() also leaks an unhandled rejection from inside the SDK (once per listener). Swallow only the errors the
// SDK itself rejects with there, so an error thrown by the plugin's own auth listener still surfaces.
const sdk = AuthClient.prototype as unknown as { _emitInitialSession: (this: unknown, id: string) => Promise<void> }
const emitInitialSession = sdk._emitInitialSession
sdk._emitInitialSession = function (id) {
  return emitInitialSession.call(this, id).catch((error) => {
    if (!(error instanceof DOMException) && !isAuthError(error)) throw error
  })
}

const session: { value: Session | null } = { value: null }
const user: { value: Record<string, unknown> | null } = { value: null }
const mfa: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }
const nuxtApp = { isHydrating: false, payload: { serverRendered: false }, hook: vi.fn() }

const storageKey = 'sb-test-auth-token'
const store = new Map<string, string>()
let storageFull = false
const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (storageFull) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    store.set(key, value)
  },
  removeItem: (key: string) => {
    store.delete(key)
  },
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let refreshResponse: () => Response
let userResponse: () => Response
const fetchStub = vi.fn(async (input: string | URL | Request) => {
  const { pathname } = new URL(input instanceof Request ? input.url : input)
  if (pathname === '/auth/v1/token') return refreshResponse()
  if (pathname === '/auth/v1/user') return userResponse()
  return json(404, {})
})

const auth = { throwOnError: false }

vi.mock('#imports', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
  useNuxtApp: () => nuxtApp,
  useRuntimeConfig: () => ({
    public: {
      supabase: {
        mfa: { enabled: true },
        url: 'https://example.supabase.co',
        key: 'key',
        cookieOptions: {},
        cookiePrefix: 'sb',
        useSsrCookies: false,
        clientOptions: {
          // No auto refresh: its ticker would refresh in the background and make the tests racy.
          auth: { storage, storageKey, autoRefreshToken: false, detectSessionInUrl: false, throwOnError: auth.throwOnError },
          global: { fetch: fetchStub },
        },
        timezone: '',
      },
    },
  }),
}))
vi.mock('../src/runtime/composables/useSupabaseSession', () => ({ useSupabaseSession: () => session }))
vi.mock('../src/runtime/composables/useSupabaseUser', () => ({ useSupabaseUser: () => user }))
vi.mock('../src/runtime/utils/mfa-store', () => ({ useSupabaseMfaState: () => mfa }))

const { default: plugin } = await import('../src/runtime/plugins/supabase.client')
const { setup } = plugin as unknown as {
  setup: (nuxtApp: { provide: (name: string, value: { client: SupabaseClient }) => void }) => Promise<void>
}

const now = () => Math.floor(Date.now() / 1000)
const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
// HS256 tokens are verified through GET /user, so the stubbed Auth server decides whether the claims are valid.
const accessToken = (sub: string) =>
  `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url({ sub, exp: now() + 3600, aal: 'aal1' })}.c2lnbmF0dXJl`

function sessionFor(sub: string, expiresAt: number) {
  return {
    access_token: accessToken(sub),
    refresh_token: `refresh-${sub}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: sub, aud: 'authenticated', factors: [{ id: 'factor', status: 'verified' }] },
  }
}

const pageStart = () => nuxtApp.hook.mock.calls.findLast(([name]) => name === 'page:start')![1] as () => Promise<void>

async function setupPlugin() {
  let client: SupabaseClient | undefined
  await setup({ provide: (_, value) => (client = value.client) })
  return client!
}

const settle = () => new Promise(resolve => setTimeout(resolve, 10))

// The plugin attaches no handler to the promises of its auth listener, check that none of them rejects.
const unhandled: unknown[] = []
const onUnhandled = (reason: unknown) => unhandled.push(reason)
beforeAll(() => {
  process.on('unhandledRejection', onUnhandled)
})
afterAll(() => {
  process.off('unhandledRejection', onUnhandled)
})

describe('supabase client plugin with a rejecting auth client', () => {
  beforeEach(() => {
    session.value = null
    user.value = null
    mfa.value = { ...EMPTY_MFA_STATE }
    store.clear()
    storageFull = false
    auth.throwOnError = false
    refreshResponse = () => json(200, sessionFor('refreshed', now() + 3600))
    userResponse = () => json(200, { id: 'user-id', aud: 'authenticated' })
    vi.resetAllMocks()
    unhandled.length = 0
  })

  afterEach(async () => {
    await settle()
    expect(unhandled).toEqual([])
  })

  describe('when the refreshed session cannot be saved to a full storage', () => {
    beforeEach(() => {
      store.set(storageKey, JSON.stringify(sessionFor('expired', now() - 60)))
      storageFull = true
    })

    it('finishes setup without a session or user', async () => {
      await expect(setupPlugin()).resolves.toBeDefined()

      expect(fetchStub).toHaveBeenCalledWith(expect.stringContaining('/token?grant_type=refresh_token'), expect.anything())
      expect(session.value).toBeNull()
      expect(user.value).toBeNull()
      expect(mfa.value).toEqual(EMPTY_MFA_STATE)
    })

    it('lets page:start resolve and clears the user', async () => {
      const client = await setupPlugin()
      // Precondition: the SDK rejects instead of returning an error.
      await expect(client.auth.getClaims()).rejects.toMatchObject({ name: 'QuotaExceededError' })
      user.value = { sub: 'stale' }

      await expect(pageStart()()).resolves.toBeUndefined()
      expect(user.value).toBeNull()
    })
  })

  describe('with `auth.throwOnError`', () => {
    beforeEach(() => {
      auth.throwOnError = true
    })

    it('finishes setup when the refresh token of the stored session is rejected', async () => {
      store.set(storageKey, JSON.stringify(sessionFor('expired', now() - 60)))
      refreshResponse = () => json(400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' })

      await expect(setupPlugin()).resolves.toBeDefined()
      expect(session.value).toBeNull()
      expect(user.value).toBeNull()
      // auth-js drops the dead session from storage.
      expect(store.has(storageKey)).toBe(false)
    })

    it('keeps the stored session and restores MFA when its claims are rejected', async () => {
      const stored = sessionFor('user-id', now() + 3600)
      store.set(storageKey, JSON.stringify(stored))
      userResponse = () => json(403, { error_code: 'bad_jwt', msg: 'invalid JWT' })

      const client = await setupPlugin()
      expect(session.value?.access_token).toBe(stored.access_token)
      expect(user.value).toBeNull()
      expect(mfa.value.nextLevel).toBe('aal2')

      await expect(pageStart()()).resolves.toBeUndefined()
      expect(user.value).toBeNull()
      // Precondition: the SDK rejects instead of returning an error.
      await expect(client.auth.getClaims()).rejects.toMatchObject({ code: 'bad_jwt' })
    })

    it('clears the user without an unhandled rejection when the claims of a refreshed session are rejected', async () => {
      store.set(storageKey, JSON.stringify(sessionFor('user-id', now() + 3600)))
      const client = await setupPlugin()
      expect(user.value).toMatchObject({ sub: 'user-id' })

      userResponse = () => json(403, { error_code: 'bad_jwt', msg: 'invalid JWT' })
      await client.auth.refreshSession()
      await settle()

      expect(unhandled).toEqual([])
      expect(session.value?.refresh_token).toBe('refresh-refreshed')
      expect(user.value).toBeNull()
    })

    // Regression guard: with valid tokens the real client still fills the session and user.
    it('sets the session and user from storage and from a refresh', async () => {
      store.set(storageKey, JSON.stringify(sessionFor('user-id', now() + 3600)))
      const client = await setupPlugin()
      expect(user.value).toMatchObject({ sub: 'user-id' })

      await client.auth.refreshSession()
      await settle()
      expect(session.value?.refresh_token).toBe('refresh-refreshed')
      expect(user.value).toMatchObject({ sub: 'refreshed' })
    })
  })
})
