import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

// Runs the client plugin against the real auth client while the Auth server fails (nuxt-modules/supabase#685).

const session: { value: Session | null } = { value: null }
const user: { value: Record<string, unknown> | null } = { value: null }
const mfa: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }
const nuxtApp = { isHydrating: false, payload: { serverRendered: false }, hook: vi.fn() }

const storageKey = 'sb-test-auth-token'
const store = new Map<string, string>()
const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
}
const authOptions = { storage, storageKey, autoRefreshToken: false, detectSessionInUrl: false, throwOnError: false }

const now = () => Math.floor(Date.now() / 1000)
const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const createSession = (sub: string, { aal = 'aal1', expiresIn = 3600, header = {} } = {}) => {
  const expiresAt = now() + expiresIn
  return {
    access_token: `${base64Url({ alg: 'HS256', typ: 'JWT', ...header })}.${base64Url({ sub, aal, exp: expiresAt, jti: crypto.randomUUID() })}.c2lnbmF0dXJl`,
    refresh_token: `refresh-${sub}`,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: expiresAt,
    user: { id: sub, aud: 'authenticated' },
  } as Session
}
const setSession = (value: Session) => store.set(storageKey, JSON.stringify(value))

const available = () => Response.json({ id: 'user-id', aud: 'authenticated' })
const failWith = (status: number, body: object = { message: 'failed' }) => () => Response.json(body, { status })
const offline = () => {
  throw new TypeError('Failed to fetch')
}
const respond = vi.fn<(pathname: string) => Response | Promise<Response>>()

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
          auth: authOptions,
          global: { fetch: async (input: string | URL | Request) => respond(new URL(input instanceof Request ? input.url : input).pathname) },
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

let client: SupabaseClient

async function start() {
  await setup({ provide: (_, value) => (client = value.client) })
  // INITIAL_SESSION is emitted after setup
  await new Promise(resolve => setTimeout(resolve))
}

async function navigate() {
  const [, callback] = nuxtApp.hook.mock.calls.findLast(([name]) => name === 'page:start')!
  await callback()
}

describe('supabase client plugin while the Auth server fails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    respond.mockReset().mockImplementation(available)
    store.clear()
    session.value = null
    user.value = null
    mfa.value = { ...EMPTY_MFA_STATE }
    authOptions.throwOnError = false
  })

  describe.each([false, true])('with `throwOnError: %s`', (throwOnError) => {
    beforeEach(async () => {
      authOptions.throwOnError = throwOnError
      setSession(createSession('user-id'))
      await start()
      expect(user.value).toMatchObject({ sub: 'user-id' })
    })

    it.each([
      ['answers 500', failWith(500)],
      ['answers 503', failWith(503)],
      ['cannot be reached', offline],
    ])('keeps the verified user on a navigation when Auth %s', async (_, response) => {
      const verified = user.value
      respond.mockImplementation(response)

      await navigate()
      await navigate()
      expect(user.value).toEqual(verified)
      expect(session.value).not.toBeNull()

      respond.mockImplementation(available)
      await navigate()
      expect(user.value).toEqual(verified)
    })

    it.each([
      ['a deleted user', failWith(403, { code: 'user_not_found', message: 'User not found' })],
      ['a rejected token', failWith(403, { code: 'bad_jwt', message: 'invalid JWT' })],
      ['a revoked session', failWith(403, { code: 'session_not_found', message: 'Session not found' })],
      ['a rejected API key', failWith(401)],
    ])('clears the user on %s', async (_, response) => {
      respond.mockImplementation(response)

      await navigate()
      expect(user.value).toBeNull()
    })

    it('clears the user when the token is rejected after an outage', async () => {
      respond.mockImplementation(failWith(503))
      await navigate()
      expect(user.value).not.toBeNull()

      respond.mockImplementation(failWith(403, { code: 'bad_jwt', message: 'invalid JWT' }))
      await navigate()
      expect(user.value).toBeNull()
    })

    it('clears the user when the verified claims have expired', async () => {
      respond.mockImplementation(failWith(503))
      // An expired stored token would be refreshed first, which the SDK retries for up to 30 seconds
      user.value = { ...user.value, exp: now() }

      await navigate()
      expect(user.value).toBeNull()
    })

    it('clears the user when the session ends while the request is failing', async () => {
      let fail!: () => void
      respond.mockImplementationOnce(() => new Promise(resolve => (fail = () => resolve(failWith(503)()))))
      const navigation = navigate()
      await vi.waitFor(() => expect(fail).toBeTypeOf('function'))

      session.value = null
      user.value = null
      fail()
      await navigation
      expect(user.value).toBeNull()
    })
  })

  it('never sets a user from claims that were not verified', async () => {
    respond.mockImplementation(failWith(503))
    setSession(createSession('user-id'))

    await start()
    await navigate()
    expect(session.value).not.toBeNull()
    expect(user.value).toBeNull()
  })

  it('keeps the user rendered by the server, its session has no `user`', async () => {
    const stored = createSession('user-id')
    const { user: _, ...serverSession } = stored
    setSession(stored)
    session.value = serverSession as Session
    user.value = { sub: 'user-id', aal: 'aal1', exp: stored.expires_at }
    respond.mockImplementation(failWith(503))

    await start()
    await navigate()
    expect(user.value).toMatchObject({ sub: 'user-id' })
  })

  it('keeps the user when the signing keys cannot be fetched', async () => {
    const stored = createSession('user-id', { header: { alg: 'ES256', kid: 'key-id' } })
    setSession(stored)
    session.value = stored
    user.value = { sub: 'user-id', aal: 'aal1', exp: stored.expires_at }
    respond.mockImplementation(failWith(503))

    await start()
    await navigate()
    expect(respond).toHaveBeenCalledWith('/auth/v1/.well-known/jwks.json')
    expect(user.value).toMatchObject({ sub: 'user-id' })
  })

  describe('when the session changes during the outage', () => {
    const changeSession = async (next: Session) => {
      setSession(createSession('user-id'))
      await start()
      respond.mockImplementation(pathname => pathname === '/auth/v1/token' ? Response.json(next) : failWith(503)())
      await client.auth.refreshSession()
      await vi.waitFor(() => expect(session.value?.access_token).toBe(next.access_token))
      await navigate()
    }

    it('keeps the user when the token was refreshed', async () => {
      await changeSession(createSession('user-id'))
      expect(user.value).toMatchObject({ sub: 'user-id' })
    })

    it('keeps the user with the verified level when MFA was completed', async () => {
      await changeSession(createSession('user-id', { aal: 'aal2' }))
      expect(user.value).toMatchObject({ sub: 'user-id', aal: 'aal1' })
      expect(mfa.value.currentLevel).toBe('aal2')
    })

    it('clears the user when someone else signed in', async () => {
      await changeSession(createSession('other-id'))
      expect(user.value).toBeNull()
    })
  })
})
