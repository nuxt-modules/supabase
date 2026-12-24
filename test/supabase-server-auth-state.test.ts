import { expect, it, vi } from 'vitest'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'
import plugin from '../src/runtime/plugins/supabase.server'

const getUser = vi.fn(async () => ({ data: { user: { factors: [{ status: 'verified' }] } } }))
const state = { value: EMPTY_MFA_STATE }
const route = { path: '/plan', meta: {} }

vi.mock('h3', () => ({}))
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser } }) }))
vi.mock('../src/runtime/server/services', () => ({
  serverSupabaseSession: async () => ({ access_token: 'token' }),
  serverSupabaseUser: async () => ({ aal: 'aal1' }),
}))
vi.mock('#imports', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
  useRequestEvent: () => ({ context: {} }),
  useRoute: () => route,
  useState: (key: string) => key === 'supabase_mfa' ? state : { value: null },
  useRuntimeConfig: () => ({ public: { supabase: {
    useSsrCookies: true,
    clientOptions: {},
    redirectOptions: { exclude: ['/public'] },
    mfa: { enabled: true, challenge: '/challenge', verifyFactorsOnServer: true },
  } } }),
}))

it.each([
  ['/plan', {}, 'aal2'],
  ['/challenge', {}, 'aal2'],
  ['/public', {}, null],
  ['/plan', { supabaseMfa: false }, null],
] as const)('initializes MFA before middleware on %s with %o', async (path, meta, nextLevel) => {
  getUser.mockClear()
  state.value = EMPTY_MFA_STATE
  Object.assign(route, { path, meta })
  const { setup } = plugin as unknown as { setup: (app: { provide: () => void }) => Promise<void> }
  await setup({ provide: vi.fn() })
  expect(state.value).toMatchObject({ currentLevel: 'aal1', nextLevel })
  expect(getUser).toHaveBeenCalledTimes(nextLevel ? 1 : 0)
})
