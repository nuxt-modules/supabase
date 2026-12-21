import { describe, expect, it, vi } from 'vitest'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { MfaState } from '../src/types'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

// Runs the client plugin against the real auth client (`useSsrCookies: false`, the setup from nuxt-modules/supabase#669).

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

const now = () => Math.floor(Date.now() / 1000)
const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
// HS256 tokens are verified through GET /user, so the stubbed Auth server decides whether the claims are valid.
const accessToken = (sub: string) =>
  `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url({ sub, exp: now() + 3600, aal: 'aal1' })}.c2lnbmF0dXJl`
const sessionFor = (sub: string, expiresAt: number) => ({
  access_token: accessToken(sub),
  refresh_token: `refresh-${sub}`,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: expiresAt,
  user: { id: sub, aud: 'authenticated' },
})

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
const fetchStub = vi.fn(async (input: string | URL | Request) => {
  const { pathname } = new URL(input instanceof Request ? input.url : input)
  return pathname === '/auth/v1/token' ? json(sessionFor('refreshed', now() + 3600)) : json({ id: 'user-id', aud: 'authenticated' })
})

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
          // No auto refresh: its ticker would refresh in the background and make the test racy.
          auth: { storage, storageKey, autoRefreshToken: false, detectSessionInUrl: false },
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

describe('supabase client plugin with the real auth client', () => {
  it('resolves page:start and clears the user when the refreshed session cannot be saved', async () => {
    store.set(storageKey, JSON.stringify(sessionFor('user-id', now() + 3600)))
    let client!: SupabaseClient
    await setup({ provide: (_, value) => (client = value.client) })
    expect(user.value).toMatchObject({ sub: 'user-id' })

    store.set(storageKey, JSON.stringify(sessionFor('user-id', now() - 60)))
    storageFull = true
    // Precondition: the SDK rejects instead of returning an error.
    await expect(client.auth.getClaims()).rejects.toMatchObject({ name: 'QuotaExceededError' })

    const pageStart = nuxtApp.hook.mock.calls.find(([name]) => name === 'page:start')![1] as () => Promise<void>
    await expect(pageStart()).resolves.toBeUndefined()
    expect(user.value).toBeNull()
  })
})
