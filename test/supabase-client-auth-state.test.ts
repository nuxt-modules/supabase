import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { AuthApiError, type Session } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { buildFailedMfaState, buildMfaState, EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'
import { mfaStateFromSession } from '../src/runtime/utils/mfa-state'

const session: { value: Session | null } = { value: null }
const user: { value: Record<string, unknown> | null } = { value: null }
const mfa: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }
const nuxtApp = { isHydrating: true, payload: { serverRendered: false }, hook: vi.fn() }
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

type Hooks = {
  hook: (name: string, callback: () => unknown) => () => void
  callHook: (name: string) => Promise<void> | void
}

// hookable is a dependency of nuxt and not hoisted, so resolve it from there.
async function loadHookable(): Promise<{ createHooks: () => Hooks }> {
  const nuxtPackage = realpathSync(fileURLToPath(new URL('../node_modules/nuxt/package.json', import.meta.url)))
  return import(pathToFileURL(createRequire(nuxtPackage).resolve('hookable')).href)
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
    vi.resetAllMocks()
    await setup({ provide: vi.fn() })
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
    // Saving a refreshed session to full storage throws a non-auth error, and with `auth.throwOnError` every auth error
    // is thrown instead of returned.
    const rejections = [
      ['a full storage', new DOMException('Quota full', 'QuotaExceededError')],
      ['throwOnError', new AuthApiError('Invalid Refresh Token: Refresh Token Not Found', 400, 'refresh_token_not_found')],
    ] as const
    const pageStart = () => nuxtApp.hook.mock.calls.findLast(([name]) => name === 'page:start')![1] as () => Promise<void>

    function trackUnhandledRejections() {
      const reasons: unknown[] = []
      const listener = (reason: unknown) => reasons.push(reason)
      process.on('unhandledRejection', listener)
      onTestFinished(() => {
        process.off('unhandledRejection', listener)
      })
      return reasons
    }

    describe('in plugin setup', () => {
      it.each(rejections)('finishes and registers its hooks when getSession rejects (%s)', async (_, error) => {
        vi.resetAllMocks()
        auth.getSession.mockRejectedValueOnce(error)

        await expect(setup({ provide: vi.fn() })).resolves.toBeUndefined()
        expect(session.value).toBeNull()
        expect(user.value).toBeNull()
        expect(mfa.value).toEqual(EMPTY_MFA_STATE)
        expect(auth.getClaims).not.toHaveBeenCalled()
        expect(nuxtApp.hook).toHaveBeenCalledWith('page:start', expect.any(Function))
        expect(auth.onAuthStateChange).toHaveBeenCalledOnce()
      })

      it.each(rejections)('keeps the stored session, clears the user and restores MFA when getClaims rejects (%s)', async (_, error) => {
        user.value = { sub: 'stale' }
        auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
        auth.getClaims.mockRejectedValueOnce(error)

        await expect(setup({ provide: vi.fn() })).resolves.toBeUndefined()
        expect(session.value).toEqual(storedSession)
        expect(user.value).toBeNull()
        expect(mfa.value.nextLevel).toBe('aal2')
      })

      it('restores MFA after hydration when getClaims rejects on a server-rendered page', async () => {
        nuxtApp.payload.serverRendered = true
        auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
        auth.getClaims.mockRejectedValueOnce(rejections[0][1])

        await expect(setup({ provide: vi.fn() })).resolves.toBeUndefined()
        expect(session.value).toEqual(storedSession)
        expect(user.value).toBeNull()

        finishHydration()
        expect(mfa.value.nextLevel).toBe('aal2')
      })

      // Regression guard: the success path is unchanged.
      it('sets the user from storage before setup resolves', async () => {
        auth.getSession.mockResolvedValueOnce({ data: { session: storedSession }, error: null })
        auth.getClaims.mockResolvedValueOnce({ data: { claims: { sub: 'stored-user' } }, error: null } as never)

        await setup({ provide: vi.fn() })
        expect(user.value).toEqual({ sub: 'stored-user' })
      })
    })

    describe('on page:start', () => {
      it.each(rejections)('resolves and clears the user (%s)', async (_, error) => {
        user.value = { sub: 'user-id' }
        auth.getClaims.mockRejectedValueOnce(error)

        await expect(pageStart()()).resolves.toBeUndefined()
        expect(user.value).toBeNull()
      })

      it.each(rejections)('does not stop the page:start hooks registered after the plugin (%s)', async (_, error) => {
        // Nuxt runs the hooks of an event serially with hookable, NuxtPage awaits the result before page:finish.
        const { createHooks } = await loadHookable()
        const hooks = createHooks()
        nuxtApp.hook.mockImplementation((name: string, callback: () => unknown) => hooks.hook(name, callback))
        onTestFinished(() => {
          nuxtApp.hook.mockReset()
        })
        await setup({ provide: vi.fn() })
        const laterHook = vi.fn()
        hooks.hook('page:start', laterHook)
        auth.getClaims.mockRejectedValueOnce(error)

        await expect(hooks.callHook('page:start')).resolves.toBeUndefined()
        expect(laterHook).toHaveBeenCalledOnce()
      })

      it('clears the stale user and keeps the session when a session is set', async () => {
        const current = { access_token: 'token', user: { id: 'user-id' } } as Session
        session.value = current
        user.value = { sub: 'stale' }
        auth.getClaims.mockRejectedValueOnce(rejections[1][1])

        await expect(pageStart()()).resolves.toBeUndefined()
        expect(user.value).toBeNull()
        expect(session.value).toBe(current)
      })

      it('resolves while a server-rendered page hydrates', async () => {
        nuxtApp.payload.serverRendered = true
        session.value = { access_token: 'token' } as Session
        user.value = { sub: 'server-user' }
        auth.getClaims.mockRejectedValueOnce(rejections[0][1])

        await expect(pageStart()()).resolves.toBeUndefined()
        expect(user.value).toBeNull()
      })

      it('keeps the user of a newer session when its read rejects late', async () => {
        let reject!: (error: unknown) => void
        session.value = { access_token: 'token-a', user: { id: 'user-id' } } as Session
        auth.getClaims.mockImplementationOnce(() => new Promise((_, rejectRead) => (reject = rejectRead)) as never)
        const hook = pageStart()()

        authCallback('SIGNED_IN', { access_token: 'token-b', user: { id: 'user-id' } } as Session)
        await flushPromises()
        reject(rejections[1][1])
        await hook

        expect(user.value).toEqual({ sub: 'user-id', jwt: 'token-b' })
      })

      // Regression guard: an error result already cleared the user before the fix.
      it('still clears the user when the claims come back with an auth error', async () => {
        user.value = { sub: 'user-id' }
        auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error('Auth session missing!') } as never)

        await pageStart()()
        expect(user.value).toBeNull()
      })

      // Regression guard: the success path is unchanged.
      it('sets the user from the claims before the hook resolves', async () => {
        auth.getClaims.mockResolvedValueOnce({ data: { claims: { sub: 'page-user' } }, error: null } as never)

        await pageStart()()
        expect(user.value).toEqual({ sub: 'page-user' })
      })
    })

    describe('on an auth event', () => {
      // getClaims(jwt) neither reads nor writes storage, so only `throwOnError` makes it reject here.
      it.each([rejections[1]])('clears the user, keeps the event session and MFA, and handles the rejection (%s)', async (_, error) => {
        const unhandled = trackUnhandledRejections()
        const refreshed = {
          access_token: 'token-from-event',
          user: { id: 'user-id', factors: [{ status: 'verified' }] },
        } as Session
        session.value = { access_token: 'old-token', user: { id: 'user-id' } } as Session
        user.value = { sub: 'stale' }
        auth.getClaims.mockRejectedValueOnce(error)

        authCallback('TOKEN_REFRESHED', refreshed)
        await flushPromises()

        expect(unhandled).toEqual([])
        expect(auth.getClaims).toHaveBeenCalledWith('token-from-event')
        expect(user.value).toBeNull()
        expect(session.value).toEqual(refreshed)
        expect(mfa.value).toEqual(mfaStateFromSession(refreshed))
        expect(mfa.value.nextLevel).toBe('aal2')
      })

      it('keeps the user of a newer event when the claims of an older one reject late', async () => {
        let reject!: (error: unknown) => void
        auth.getClaims.mockImplementationOnce(() => new Promise((_, rejectRead) => (reject = rejectRead)) as never)

        authCallback('TOKEN_REFRESHED', { access_token: 'token-a', user: { id: 'user-id' } } as Session)
        authCallback('SIGNED_IN', { access_token: 'token-b', user: { id: 'user-id' } } as Session)
        await flushPromises()
        reject(rejections[1][1])
        await flushPromises()

        expect(user.value).toEqual({ sub: 'user-id', jwt: 'token-b' })
      })

      // Regression guard: an error result already cleared the user before the fix.
      it('clears the stale user when the claims come back with an auth error', async () => {
        session.value = { access_token: 'old-token', user: { id: 'user-id' } } as Session
        user.value = { sub: 'stale' }
        auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error('invalid JWT') } as never)

        authCallback('TOKEN_REFRESHED', { access_token: 'token-from-event', user: { id: 'user-id' } } as Session)
        await flushPromises()

        expect(user.value).toBeNull()
      })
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
