import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'

const session: { value: Session | null } = { value: null }
const user: { value: Record<string, unknown> | null } = { value: null }

let authCallback: (event: string, session: Session | null) => void
const auth = {
  getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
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
  useNuxtApp: () => ({ hook: vi.fn() }),
  useRuntimeConfig: () => ({
    public: {
      supabase: {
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

const { default: plugin } = await import('../src/runtime/plugins/supabase.client')
const { setup } = plugin as unknown as { setup: (nuxtApp: { provide: () => void }) => Promise<void> }

const flushPromises = () => new Promise(resolve => setTimeout(resolve))

describe('supabase client plugin auth state', () => {
  beforeEach(async () => {
    session.value = null
    user.value = null
    vi.clearAllMocks()
    await setup({ provide: vi.fn() })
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

    authCallback('SIGNED_OUT', null)

    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
  })
})
