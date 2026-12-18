import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { buildFailedMfaState, buildMfaState, EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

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
    vi.clearAllMocks()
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
