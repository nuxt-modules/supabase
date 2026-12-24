import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MfaState } from '../src/types'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

const session: { value: unknown } = { value: null }
const user: { value: unknown } = { value: null }
const mfa: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }

const cookieSession = { access_token: 'token', refresh_token: 'refresh', expires_at: 9999999999 }
const serverSupabaseSession = vi.fn()
const serverSupabaseUser = vi.fn()
const getUser = vi.fn(async () => ({ data: { user: { factors: [{ status: 'verified' }] } } }))

let useSsrCookies = true

vi.mock('#imports', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
  useRequestEvent: () => ({ context: {} }),
  useRoute: () => ({ path: '/protected', meta: {} }),
  useRuntimeConfig: () => ({
    public: {
      supabase: {
        url: 'https://example.supabase.co',
        key: 'key',
        cookieOptions: {},
        cookiePrefix: 'sb',
        useSsrCookies,
        clientOptions: {},
        timezone: '',
        redirectOptions: {},
        mfa: { enabled: true, challenge: '/challenge', verifyFactorsOnServer: true },
      },
    },
  }),
}))
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser } }), parseCookieHeader: () => [] }))
vi.mock('../src/runtime/server/services', () => ({ serverSupabaseSession, serverSupabaseUser }))
vi.mock('../src/runtime/composables/useSupabaseSession', () => ({ useSupabaseSession: () => session }))
vi.mock('../src/runtime/composables/useSupabaseUser', () => ({ useSupabaseUser: () => user }))
vi.mock('../src/runtime/utils/mfa-store', () => ({ useSupabaseMfaState: () => mfa }))

const { default: plugin } = await import('../src/runtime/plugins/supabase.server')
const { setup } = plugin as unknown as { setup: (nuxtApp: { provide: () => void }) => Promise<void> }

describe('supabase server plugin session state', () => {
  beforeEach(() => {
    session.value = null
    user.value = null
    mfa.value = { ...EMPTY_MFA_STATE }
    useSsrCookies = true
    getUser.mockClear()
    serverSupabaseSession.mockReset().mockResolvedValue(cookieSession)
    serverSupabaseUser.mockReset().mockResolvedValue({ sub: 'user-id' })
  })

  it('sets the session and the user when the claims are verified', async () => {
    await setup({ provide: vi.fn() })

    expect(session.value).toEqual(cookieSession)
    expect(user.value).toEqual({ sub: 'user-id' })
    expect(mfa.value).toMatchObject({ currentLevel: 'aal1', nextLevel: 'aal2' })
  })

  it('drops a cookie session whose claims are rejected', async () => {
    serverSupabaseUser.mockRejectedValue(new Error('invalid JWT'))

    await setup({ provide: vi.fn() })

    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
    expect(mfa.value).toEqual(EMPTY_MFA_STATE)
    expect(getUser).not.toHaveBeenCalled()
  })

  it('drops a cookie session without claims', async () => {
    serverSupabaseUser.mockResolvedValue(null)

    await setup({ provide: vi.fn() })

    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
    expect(mfa.value).toEqual(EMPTY_MFA_STATE)
    expect(getUser).not.toHaveBeenCalled()
  })

  it('stays signed out without a cookie session', async () => {
    serverSupabaseSession.mockResolvedValue(null)
    serverSupabaseUser.mockResolvedValue(null)

    await setup({ provide: vi.fn() })

    expect(session.value).toBeNull()
    expect(user.value).toBeNull()
  })

  it('does not read the cookie when SSR cookies are disabled', async () => {
    useSsrCookies = false

    await setup({ provide: vi.fn() })

    expect(serverSupabaseSession).not.toHaveBeenCalled()
    expect(session.value).toBeNull()
  })
})
