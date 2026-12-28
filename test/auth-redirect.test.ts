import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MfaState } from '../src/types'
import { EMPTY_MFA_STATE } from '../src/runtime/utils/mfa'

type Middleware = (to: { path: string, fullPath: string, meta: Record<string, unknown> }) => unknown

const session: { value: unknown } = { value: null }
const redirectPath: { value: string | null } = { value: null }
const mfaState: { value: MfaState } = { value: { ...EMPTY_MFA_STATE } }
const navigateTo = vi.fn((path: string) => ({ redirectedTo: path }))
// The browser client holds the session the MFA level and factors are read from
const client = { auth: { getSession: async () => ({ data: { session: session.value }, error: null }) } }

let middleware: Middleware
let redirectOptions: Record<string, unknown>
let mfa: Record<string, unknown>

vi.mock('#imports', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
  defineNuxtRouteMiddleware: (handler: unknown) => handler,
  addRouteMiddleware: (_name: string, handler: Middleware) => {
    middleware = handler
  },
  useRuntimeConfig: () => ({ public: { supabase: { redirect: true, redirectOptions, mfa } } }),
  navigateTo,
  useNuxtApp: () => ({ isHydrating: false, payload: {} }),
  useRouter: vi.fn(),
  watch: vi.fn(),
}))
vi.mock('../src/runtime/composables/useSupabaseSession', () => ({ useSupabaseSession: () => session }))
vi.mock('../src/runtime/composables/useSupabaseUser', () => ({ useSupabaseUser: () => ({ value: null }) }))
vi.mock('../src/runtime/composables/useSupabaseClient', () => ({ useSupabaseClient: () => client }))
vi.mock('../src/runtime/composables/useSupabaseCookieRedirect', () => ({
  useSupabaseCookieRedirect: () => ({ path: redirectPath }),
}))
vi.mock('../src/runtime/utils/mfa-store', () => ({ useSupabaseMfaState: () => mfaState }))

const { default: plugin } = await import('../src/runtime/plugins/auth-redirect')
;(plugin as unknown as { setup: () => void }).setup()

const visit = async (path: string) => middleware({ path, fullPath: path, meta: {} })
const toLogin = { redirectedTo: '/login' }

describe('auth redirect', () => {
  beforeEach(() => {
    session.value = null
    redirectPath.value = null
    mfaState.value = { ...EMPTY_MFA_STATE }
    navigateTo.mockClear()
    redirectOptions = { login: '/login', callback: '/confirm', exclude: [] }
    mfa = { enabled: false }
  })

  it('redirects every page except the login, callback and excluded routes', async () => {
    redirectOptions.exclude = ['/public', '/docs/*']

    expect(await visit('/')).toEqual(toLogin)
    expect(await visit('/admin')).toEqual(toLogin)
    expect(await visit('/login')).toBeUndefined()
    expect(await visit('/confirm')).toBeUndefined()
    expect(await visit('/public')).toBeUndefined()
    expect(await visit('/docs/intro')).toBeUndefined()
  })

  it('does not redirect with a session', async () => {
    session.value = { access_token: 'token' }

    expect(await visit('/admin')).toBeUndefined()
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('redirects only the included routes', async () => {
    redirectOptions.include = ['/admin(/*)?']

    expect(await visit('/admin')).toEqual(toLogin)
    expect(await visit('/admin/users')).toEqual(toLogin)
    expect(await visit('/')).toBeUndefined()
    expect(await visit('/about')).toBeUndefined()
    expect(await visit('/administrator')).toBeUndefined()
  })

  it.each(['/admin/', '/ADMIN', '/Admin/', '/admin//', '//admin'])('redirects %s, another spelling of an included page', async (path) => {
    redirectOptions.include = ['/admin']

    expect(await visit(path)).toEqual(toLogin)
  })

  it.each(['/ADMIN/users', '/Admin/Users/', '/admin/users/'])('redirects %s below an included route', async (path) => {
    redirectOptions.include = ['/admin/*']

    expect(await visit(path)).toEqual(toLogin)
  })

  it('keeps excluded routes exact, so a different spelling stays behind the redirect', async () => {
    redirectOptions.exclude = ['/public', '/share/abc']

    expect(await visit('/public')).toBeUndefined()
    expect(await visit('/public/')).toEqual(toLogin)
    expect(await visit('/PUBLIC')).toEqual(toLogin)
    expect(await visit('/share/ABC')).toEqual(toLogin)
    expect(await visit('/LOGIN')).toEqual(toLogin)
  })

  it('applies excluded routes inside included ones', async () => {
    redirectOptions.include = ['/admin(/*)?']
    redirectOptions.exclude = ['/admin/help']

    expect(await visit('/admin/help')).toBeUndefined()
    expect(await visit('/admin/users')).toEqual(toLogin)
    expect(await visit('/ADMIN/help')).toEqual(toLogin)
  })

  it('still redirects a path the exact match covers when the pattern has a negation', async () => {
    redirectOptions.include = ['/admin/(?!guide$).*']

    expect(await visit('/admin/guide')).toBeUndefined()
    expect(await visit('/admin/users')).toEqual(toLogin)
    expect(await visit('/admin/GUIDE')).toEqual(toLogin)
  })

  it('never redirects the login route to itself', async () => {
    redirectOptions.login = '/app/?login'
    redirectOptions.include = ['/app']
    const target = { redirectedTo: '/app/?login' }

    expect(await visit('/app')).toEqual(target)
    expect(await visit('/app/')).toBeUndefined()

    redirectOptions.login = '/login?from=guard'
    redirectOptions.include = undefined

    expect(await visit('/admin')).toEqual({ redirectedTo: '/login?from=guard' })
    expect(await visit('/login')).toBeUndefined()
  })

  it('does not save a path that a browser reads as another host', async () => {
    redirectOptions.saveRedirectToCookie = true
    redirectPath.value = '/earlier'

    expect(await visit('//example.com/x')).toEqual(toLogin)
    expect(redirectPath.value).toBeNull()
  })

  it('saves the requested path to the redirect cookie when enabled', async () => {
    redirectOptions.include = ['/admin']
    redirectOptions.saveRedirectToCookie = true

    await visit('/ADMIN')

    expect(redirectPath.value).toBe('/ADMIN')
  })

  describe('with MFA', () => {
    const toChallenge = { redirectedTo: '/mfa/challenge' }

    beforeEach(() => {
      mfa = { enabled: true, mode: 'optional', challenge: '/mfa/challenge', enroll: '/mfa/enroll', exclude: [] }
      // An `aal1` session with a verified factor, it has to complete the challenge
      const claims = Buffer.from(JSON.stringify({ aal: 'aal1' })).toString('base64url')
      session.value = { access_token: `header.${claims}.signature`, user: { factors: [{ status: 'verified' }] } }
    })

    it.each(['/admin', '/admin/', '/ADMIN', '/adm%69n'])('requires the challenge on %s, an included page', async (path) => {
      redirectOptions.include = ['/admin']

      expect(await visit(path)).toEqual(toChallenge)
      expect(await visit('/about')).toBeUndefined()
    })

    it('keeps mfa.exclude exact, so a different spelling stays behind the challenge', async () => {
      mfa.exclude = ['/account']

      expect(await visit('/account')).toBeUndefined()
      expect(await visit('/account/')).toEqual(toChallenge)
      expect(await visit('/ACCOUNT')).toEqual(toChallenge)
    })

    it('sends a different spelling of the challenge and enroll routes to the challenge', async () => {
      expect(await visit('/mfa/challenge')).toBeUndefined()
      expect(await visit('/MFA/challenge')).toEqual(toChallenge)
      expect(await visit('/mfa/enroll/')).toEqual(toChallenge)
    })
  })
})
