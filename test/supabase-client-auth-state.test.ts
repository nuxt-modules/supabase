import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthApiError, type Session } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { buildFailedMfaState, buildMfaState, EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

const session: { value: Session | null } = { value: null }
const user: { value: Record<string, unknown> | null } = { value: null }
const mfa: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }
const nuxtApp = { isHydrating: true, payload: { serverRendered: false, state: { supabaseIsr: false } }, hook: vi.fn() }
const storedSession = { access_token: 'token', user: { factors: [{ status: 'verified' }] } } as Session

let authCallback: (event: string, session: Session | null) => void
const auth = {
  getSession: vi.fn(async () => ({ data: { session: null as Session | null }, error: null })),
  // Without a token, getClaims() reads the session from storage again.
  // When another tab signs in, its broadcast can arrive before its cookie is visible here.
  getClaims: vi.fn(async (jwt?: string) => ({
    data: jwt ? { claims: { sub: 'user-id', jwt } } : null,
    error: null,
  })),
  onAuthStateChange: vi.fn((callback: typeof authCallback) => {
    authCallback = callback
  }),
}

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
        useSsrCookies: true,
        clientOptions: {},
        timezone: '',
      },
    },
  }),
}))
vi.mock('@supabase/ssr', () => ({ createBrowserClient: () => ({ auth }) }))
vi.mock('../src/runtime/composables/useSupabaseSession', () => ({ useSupabaseSession: () => session }))
vi.mock('../src/runtime/composables/useSupabaseUser', () => ({ useSupabaseUser: () => user }))
vi.mock('../src/runtime/utils/mfa-store', () => ({ useSupabaseMfaState: () => mfa }))

const { default: plugin } = await import('../src/runtime/plugins/supabase.client')
const { setup } = plugin as unknown as { setup: (nuxtApp: { provide: () => void }) => Promise<void> }

const flushPromises = () => new Promise(resolve => setTimeout(resolve))
const pageStart = () => nuxtApp.hook.mock.calls.findLast(([name]) => name === 'page:start')![1] as () => Promise<void>

async function callHook(hook: string) {
  for (const [name, callback] of [...nuxtApp.hook.mock.calls]) {
    if (name === hook) await callback()
  }
}

function finishHydration() {
  nuxtApp.isHydrating = false
  for (const [name, callback] of nuxtApp.hook.mock.calls) {
    if (name === 'app:suspense:resolve') callback()
  }
}

describe('supabase client plugin auth state', () => {
  beforeEach(async () => {
    session.value = null
    user.value = null
    mfa.value = { ...EMPTY_MFA_STATE }
    nuxtApp.isHydrating = true
    nuxtApp.payload.serverRendered = false
    nuxtApp.payload.state.supabaseIsr = false
    vi.resetAllMocks()
    await setup({ provide: vi.fn() })
  })

  it('keeps ISR markup anonymous until hydration finishes, then restores browser auth', async () => {
    nuxtApp.payload.serverRendered = true
    nuxtApp.payload.state.supabaseIsr = true
    auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
    auth.getClaims.mockResolvedValueOnce({ data: { claims: { sub: 'user-id', jwt: 'token' } }, error: null })
    auth.onAuthStateChange.mockImplementationOnce(callback => callback('INITIAL_SESSION', storedSession))

    await setup({ provide: vi.fn() })
    await flushPromises()
    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
    expect(mfa.value).toEqual(EMPTY_MFA_STATE)

    finishHydration()
    await flushPromises()
    expect(session.value).toEqual(storedSession)
    expect(user.value?.sub).toBe('user-id')
    expect(mfa.value.nextLevel).toBe('aal2')
  })

  it('restores browser auth on ISR pages before the middleware of a navigation runs, but not for the initial one', async () => {
    nuxtApp.payload.serverRendered = true
    nuxtApp.payload.state.supabaseIsr = true
    vi.clearAllMocks()
    auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
    await setup({ provide: vi.fn() })

    // The initial navigation runs its middleware while the page still has to hydrate
    await callHook('page:loading:start')
    expect(session.value).toBeNull()

    await callHook('app:beforeMount')
    await callHook('page:loading:start')
    expect(session.value).toEqual(storedSession)

    finishHydration()
    await flushPromises()
    expect(auth.getSession).toHaveBeenCalledTimes(1)
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1)
  })

  it('restores MFA before middleware runs in SPA mode', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
    await setup({ provide: vi.fn() })
    expect(mfa.value.nextLevel).toBe('aal2')
  })

  it('restores browser-only MFA state after SSR hydration', async () => {
    nuxtApp.payload.serverRendered = true
    auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
    await setup({ provide: vi.fn() })
    expect(mfa.value).toEqual(EMPTY_MFA_STATE)

    finishHydration()
    expect(mfa.value.nextLevel).toBe('aal2')
  })

  it.each(['before', 'after'])('completes MFA from an exempt page when INITIAL_SESSION arrives %s hydration ends', async (timing) => {
    nuxtApp.payload.serverRendered = true
    session.value = { access_token: 'token' } as Session
    mfa.value = buildMfaState('aal1', null)
    await setup({ provide: vi.fn() })

    if (timing === 'before') authCallback('INITIAL_SESSION', storedSession)
    expect(mfa.value.nextLevel).toBeNull()
    finishHydration()
    if (timing === 'after') authCallback('INITIAL_SESSION', storedSession)
    expect(mfa.value).toEqual(buildMfaState('aal1', true))
  })

  it.each([buildMfaState('aal1', false), buildFailedMfaState()])('keeps the server decision on INITIAL_SESSION: %o', async (state) => {
    nuxtApp.payload.serverRendered = true
    session.value = { access_token: 'token' } as Session
    mfa.value = state
    await setup({ provide: vi.fn() })
    authCallback('INITIAL_SESSION', storedSession)
    finishHydration()
    expect(mfa.value).toEqual(state)
  })

  it('sets the user from the session in the event, not from storage', async () => {
    const signedIn = { access_token: 'token-from-event', user: { id: 'user-id' } } as Session

    authCallback('SIGNED_IN', signedIn)
    await flushPromises()

    expect(auth.getClaims).toHaveBeenCalledWith('token-from-event')
    expect(user.value).toEqual({ sub: 'user-id', jwt: 'token-from-event' })
    expect(session.value).toEqual(signedIn)
  })

  describe('when reading the session or claims rejects', () => {
    // A refreshed session that does not fit in storage rejects, and so does every auth error with `auth.throwOnError`.
    const storageError = new DOMException('Quota full', 'QuotaExceededError')
    const authError = new AuthApiError('invalid JWT', 403, 'bad_jwt')

    it('finishes setup and registers its hooks when getSession rejects', async () => {
      vi.resetAllMocks()
      auth.getSession.mockRejectedValueOnce(storageError)

      await expect(setup({ provide: vi.fn() })).resolves.toBeUndefined()
      expect(session.value).toBeNull()
      expect(user.value).toBeNull()
      expect(nuxtApp.hook).toHaveBeenCalledWith('page:start', expect.any(Function))
      expect(auth.onAuthStateChange).toHaveBeenCalledOnce()
    })

    it('keeps the stored session, clears the user and restores MFA when getClaims rejects in setup', async () => {
      user.value = { sub: 'stale' }
      auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
      auth.getClaims.mockRejectedValueOnce(storageError)

      await expect(setup({ provide: vi.fn() })).resolves.toBeUndefined()
      expect(session.value).toEqual(storedSession)
      expect(user.value).toBeNull()
      expect(mfa.value.nextLevel).toBe('aal2')
    })

    it('sets the user from storage before setup resolves', async () => {
      auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
      auth.getClaims.mockResolvedValueOnce({ data: { claims: { sub: 'stored-user' } }, error: null } as never)

      await setup({ provide: vi.fn() })
      expect(user.value).toEqual({ sub: 'stored-user' })
    })

    it('resolves page:start, clears the user and keeps the session', async () => {
      const current = { access_token: 'token', user: { id: 'user-id' } } as Session
      session.value = current
      user.value = { sub: 'stale' }
      auth.getClaims.mockRejectedValueOnce(storageError)

      await expect(pageStart()()).resolves.toBeUndefined()
      expect(user.value).toBeNull()
      expect(session.value).toBe(current)
    })

    it('still clears the user on page:start when the claims come back with an auth error', async () => {
      user.value = { sub: 'user-id' }
      auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error('Auth session missing!') } as never)

      await pageStart()()
      expect(user.value).toBeNull()
    })

    it('keeps the user of a newer session when a page:start read rejects late', async () => {
      let reject!: (error: unknown) => void
      session.value = { access_token: 'token-a', user: { id: 'user-id' } } as Session
      auth.getClaims.mockImplementationOnce(() => new Promise((_, rejectRead) => (reject = rejectRead)) as never)
      const hook = pageStart()()

      authCallback('SIGNED_IN', { access_token: 'token-b', user: { id: 'user-id' } } as Session)
      await flushPromises()
      reject(authError)
      await hook

      expect(user.value).toEqual({ sub: 'user-id', jwt: 'token-b' })
    })

    it('clears the user and keeps the event session and MFA when the claims of an auth event reject', async () => {
      const refreshed = {
        access_token: 'token-from-event',
        user: { id: 'user-id', factors: [{ status: 'verified' }] },
      } as Session
      session.value = { access_token: 'old-token', user: { id: 'user-id' } } as Session
      user.value = { sub: 'stale' }
      auth.getClaims.mockRejectedValueOnce(authError)

      authCallback('TOKEN_REFRESHED', refreshed)
      await flushPromises()

      expect(user.value).toBeNull()
      expect(session.value).toEqual(refreshed)
      expect(mfa.value.nextLevel).toBe('aal2')
    })

    it('keeps the user of a newer event when the claims of an older one reject late', async () => {
      let reject!: (error: unknown) => void
      auth.getClaims.mockImplementationOnce(() => new Promise((_, rejectRead) => (reject = rejectRead)) as never)

      authCallback('TOKEN_REFRESHED', { access_token: 'token-a', user: { id: 'user-id' } } as Session)
      authCallback('SIGNED_IN', { access_token: 'token-b', user: { id: 'user-id' } } as Session)
      await flushPromises()
      reject(authError)
      await flushPromises()

      expect(user.value).toEqual({ sub: 'user-id', jwt: 'token-b' })
    })
  })

  it('clears the user on sign out', () => {
    session.value = { access_token: 'token' } as Session
    user.value = { sub: 'user-id' }
    mfa.value = { currentLevel: 'aal2', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false }

    authCallback('SIGNED_OUT', null)

    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
    expect(mfa.value).toEqual(EMPTY_MFA_STATE)
  })
})
