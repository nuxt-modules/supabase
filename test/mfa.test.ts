import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  EMPTY_MFA_STATE,
  buildFailedMfaState,
  buildMfaState,
  isAuthoritativeMfaState,
  needsFactorsForDecision,
  normalizeAal,
  resolveAuthGuard,
  resolveMfaMode,
  resolveMfaRedirect,
  resolveMfaRouteRedirect,
  type AuthGuardInput,
} from '../src/runtime/utils/mfa'
import {
  mfaStateFromSession,
  resolveClientMfaState,
  resolveRequestMfaState,
  resolveServerMfaState,
} from '../src/runtime/utils/mfa-state'

describe('normalizeAal', () => {
  it('treats missing or unknown claims as aal1', () => {
    expect(normalizeAal(undefined)).toBe('aal1')
    expect(normalizeAal(null)).toBe('aal1')
    expect(normalizeAal('aal1')).toBe('aal1')
    expect(normalizeAal('something')).toBe('aal1')
  })

  it('keeps aal2', () => {
    expect(normalizeAal('aal2')).toBe('aal2')
  })
})

describe('resolveMfaMode', () => {
  it('uses the global mode by default', () => {
    expect(resolveMfaMode('optional', undefined)).toBe('optional')
    expect(resolveMfaMode('required', undefined)).toBe('required')
  })

  it('lets a route opt out', () => {
    expect(resolveMfaMode('required', false)).toBe(false)
  })

  it('lets a route override the mode', () => {
    expect(resolveMfaMode('optional', 'required')).toBe('required')
    expect(resolveMfaMode('required', 'optional')).toBe('optional')
  })

  it('ignores invalid meta values', () => {
    expect(resolveMfaMode('optional', 'foo')).toBe('optional')
    expect(resolveMfaMode('optional', true)).toBe('optional')
  })
})

describe('needsFactorsForDecision', () => {
  it('always needs the factors in optional mode', () => {
    expect(needsFactorsForDecision('optional', false)).toBe(true)
    expect(needsFactorsForDecision('optional', true)).toBe(true)
  })

  it('only needs the factors in required mode when an enroll route exists', () => {
    expect(needsFactorsForDecision('required', false)).toBe(false)
    expect(needsFactorsForDecision('required', true)).toBe(true)
  })
})

describe('resolveMfaRedirect', () => {
  const withFactors = (aal: string) => buildMfaState(aal, true)
  const withoutFactors = (aal: string) => buildMfaState(aal, false)
  const unresolved = (aal: string) => buildMfaState(aal, null)
  const failed = (aal: string) => buildFailedMfaState(aal)

  it('never redirects an aal2 session', () => {
    expect(resolveMfaRedirect(withFactors('aal2'), 'optional', false)).toBeNull()
    expect(resolveMfaRedirect(withoutFactors('aal2'), 'required', true)).toBeNull()
    expect(resolveMfaRedirect(failed('aal2'), 'required', true)).toBeNull()
    // Stale JWT after unenrolling a factor (aal2 / aal1)
    expect(resolveMfaRedirect(withoutFactors('aal2'), 'optional', false)).toBeNull()
  })

  describe('optional mode', () => {
    it('redirects to the challenge when a verified factor exists', () => {
      expect(resolveMfaRedirect(withFactors('aal1'), 'optional', false)).toBe('challenge')
      expect(resolveMfaRedirect(withFactors('aal1'), 'optional', true)).toBe('challenge')
    })

    it('does not redirect users without factors', () => {
      expect(resolveMfaRedirect(withoutFactors('aal1'), 'optional', false)).toBeNull()
    })

    it('does not redirect while the factor check was skipped (left to the client)', () => {
      expect(resolveMfaRedirect(unresolved('aal1'), 'optional', false)).toBeNull()
    })

    it('fails closed when the factors could not be resolved', () => {
      expect(resolveMfaRedirect(failed('aal1'), 'optional', false)).toBe('challenge')
      expect(resolveMfaRedirect(failed('aal1'), 'optional', true)).toBe('challenge')
    })

    it('treats a missing aal claim as aal1', () => {
      expect(resolveMfaRedirect(withFactors(undefined as unknown as string), 'optional', false)).toBe('challenge')
    })
  })

  describe('required mode', () => {
    it('redirects to the challenge when a verified factor exists', () => {
      expect(resolveMfaRedirect(withFactors('aal1'), 'required', true)).toBe('challenge')
    })

    it('redirects to enroll when no factor exists and an enroll route is configured', () => {
      expect(resolveMfaRedirect(withoutFactors('aal1'), 'required', true)).toBe('enroll')
    })

    it('falls back to the challenge route without an enroll route', () => {
      expect(resolveMfaRedirect(withoutFactors('aal1'), 'required', false)).toBe('challenge')
      expect(resolveMfaRedirect(unresolved('aal1'), 'required', false)).toBe('challenge')
    })

    it('redirects to the challenge while the factors are unresolved or failed', () => {
      expect(resolveMfaRedirect(unresolved('aal1'), 'required', true)).toBe('challenge')
      expect(resolveMfaRedirect(failed('aal1'), 'required', true)).toBe('challenge')
    })
  })
})

describe('resolveMfaRouteRedirect', () => {
  it('sends a user without verified factor from the challenge to the enroll route', () => {
    expect(resolveMfaRouteRedirect(buildMfaState('aal1', false), 'challenge', true)).toBe('enroll')
  })

  it('keeps the user on the challenge route without an enroll route', () => {
    expect(resolveMfaRouteRedirect(buildMfaState('aal1', false), 'challenge', false)).toBeNull()
  })

  it('sends an aal1 session with a verified factor from the enroll to the challenge route', () => {
    expect(resolveMfaRouteRedirect(buildMfaState('aal1', true), 'enroll', true)).toBe('challenge')
  })

  it('keeps users on the route they belong to', () => {
    expect(resolveMfaRouteRedirect(buildMfaState('aal1', true), 'challenge', true)).toBeNull()
    expect(resolveMfaRouteRedirect(buildMfaState('aal1', false), 'enroll', true)).toBeNull()
  })

  it('never redirects an aal2 session, it may enroll further factors', () => {
    expect(resolveMfaRouteRedirect(buildMfaState('aal2', true), 'enroll', true)).toBeNull()
    expect(resolveMfaRouteRedirect(buildMfaState('aal2', true), 'challenge', true)).toBeNull()
  })

  it('never redirects on an unresolved or failed state, the two routes cannot loop', () => {
    for (const route of ['challenge', 'enroll'] as const) {
      expect(resolveMfaRouteRedirect(buildMfaState('aal1', null), route, true)).toBeNull()
      expect(resolveMfaRouteRedirect(buildFailedMfaState('aal1'), route, true)).toBeNull()
    }
  })
})

describe('buildMfaState', () => {
  it('derives nextLevel from the verified factors', () => {
    expect(buildMfaState('aal1', true)).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
    expect(buildMfaState('aal1', false)).toEqual({ currentLevel: 'aal1', nextLevel: 'aal1', hasVerifiedFactors: false, failed: false })
    expect(buildMfaState('aal2', true)).toEqual({ currentLevel: 'aal2', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
  })

  it('leaves nextLevel unknown while the factors are unresolved', () => {
    expect(buildMfaState('aal1', null)).toEqual({ currentLevel: 'aal1', nextLevel: null, hasVerifiedFactors: null, failed: false })
  })

  it('fails closed with nextLevel aal2 when the resolution failed', () => {
    expect(buildFailedMfaState('aal1')).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: null, failed: true })
    expect(buildFailedMfaState()).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: null, failed: true })
  })

  it('only treats a state resolved against the Auth server as authoritative', () => {
    expect(isAuthoritativeMfaState(buildMfaState('aal1', true))).toBe(true)
    expect(isAuthoritativeMfaState(buildMfaState('aal1', false))).toBe(true)
    expect(isAuthoritativeMfaState(buildFailedMfaState('aal1'))).toBe(true)
    expect(isAuthoritativeMfaState(buildMfaState('aal1', null))).toBe(false)
    expect(isAuthoritativeMfaState(EMPTY_MFA_STATE)).toBe(false)
  })
})

describe('resolveAuthGuard', () => {
  const redirectOptions = { login: '/login', callback: '/confirm', exclude: ['/public/*'] }
  const mfa = { enabled: true, mode: 'optional' as const, challenge: '/mfa/challenge', enroll: '/mfa/enroll', exclude: ['/account/*'] }
  const guard = (path: string, overrides: Partial<AuthGuardInput> = {}) => resolveAuthGuard({ path, redirectOptions, mfa, ...overrides })

  it('guards and enforces the global mode on regular routes', () => {
    expect(guard('/dashboard')).toEqual({ guarded: true, mfaEnabled: true, mfaRoute: null, mfaMode: 'optional' })
    expect(guard('/dashboard', { mfa: { ...mfa, mode: 'required' } }).mfaMode).toBe('required')
  })

  it('does not guard the login, callback and excluded routes', () => {
    for (const path of ['/login', '/confirm', '/public/page']) {
      expect(guard(path)).toMatchObject({ guarded: false, mfaMode: false })
    }
  })

  it('never enforces the level on an unguarded route, whatever the page meta says', () => {
    expect(guard('/public/page', { routeMeta: 'required' }).mfaMode).toBe(false)
  })

  it('respects mfa.exclude and the page meta', () => {
    expect(guard('/account/security')).toMatchObject({ guarded: true, mfaMode: false })
    expect(guard('/dashboard', { routeMeta: false })).toMatchObject({ guarded: true, mfaMode: false })
    expect(guard('/dashboard', { routeMeta: 'required' }).mfaMode).toBe('required')
    expect(guard('/dashboard', { routeMeta: 'optional', mfa: { ...mfa, mode: 'required' } }).mfaMode).toBe('optional')
  })

  it('treats an unknown global mode as required', () => {
    expect(guard('/dashboard', { mfa: { ...mfa, mode: 'requierd' as never } }).mfaMode).toBe('required')
  })

  it('detects the MFA routes and never enforces the level on them', () => {
    expect(guard('/mfa/challenge')).toEqual({ guarded: true, mfaEnabled: true, mfaRoute: 'challenge', mfaMode: false })
    expect(guard('/mfa/enroll')).toEqual({ guarded: true, mfaEnabled: true, mfaRoute: 'enroll', mfaMode: false })
  })

  it('detects the MFA routes outside of include and inside of exclude', () => {
    const include = ['/admin/*']
    expect(guard('/mfa/challenge', { redirectOptions: { ...redirectOptions, include } })).toMatchObject({ guarded: false, mfaRoute: 'challenge' })
    expect(guard('/mfa/enroll', { redirectOptions: { ...redirectOptions, exclude: ['/mfa/*'] } })).toMatchObject({ guarded: false, mfaRoute: 'enroll' })
  })

  it('never guards the login route, also when login carries a query or a hash', () => {
    expect(guard('/login', { redirectOptions: { ...redirectOptions, login: '/login?from=guard' } }).guarded).toBe(false)
    expect(guard('/login', { redirectOptions: { ...redirectOptions, login: '/login#form' } }).guarded).toBe(false)
    expect(guard('/dashboard', { redirectOptions: { ...redirectOptions, login: '/login?from=guard' } }).guarded).toBe(true)
  })

  it('keeps login, callback, exclude and the MFA patterns exact, so a different spelling stays guarded and enforced', () => {
    for (const path of ['/LOGIN', '/login/', '/confirm/', '/Public/page', '/Account/security', '/MFA/challenge', '/mfa/enroll/']) {
      expect(guard(path)).toEqual({ guarded: true, mfaEnabled: true, mfaRoute: null, mfaMode: 'optional' })
    }
  })

  describe('with include', () => {
    const included = (path: string, routeMeta?: unknown) => guard(path, { routeMeta, redirectOptions: { ...redirectOptions, include: ['/admin', '/settings/*'] } })

    it('only guards the included routes', () => {
      expect(included('/admin')).toMatchObject({ guarded: true, mfaMode: 'optional' })
      expect(included('/settings/billing', 'required')).toMatchObject({ guarded: true, mfaMode: 'required' })
      expect(included('/dashboard')).toMatchObject({ guarded: false, mfaMode: false })
    })

    it('guards the other spellings the router resolves to an included page', () => {
      for (const path of ['/admin/', '/ADMIN', '/Admin/', '/adm%69n', '/Settings/billing/']) {
        expect(included(path)).toMatchObject({ guarded: true, mfaMode: 'optional' })
      }
      expect(included('/SETTINGS/billing', 'required').mfaMode).toBe('required')
      expect(included('/administrator').guarded).toBe(false)
    })

    it('keeps the excluded routes exact inside of include', () => {
      const options = { ...redirectOptions, include: ['/admin(/*)?'], exclude: ['/admin/help'] }
      expect(guard('/admin/help', { redirectOptions: options }).guarded).toBe(false)
      expect(guard('/ADMIN/help', { redirectOptions: options }).guarded).toBe(true)
      expect(guard('/admin/help/', { redirectOptions: options }).guarded).toBe(true)
    })
  })

  describe('without MFA', () => {
    it('is disabled without the option, when not enabled or without a challenge route', () => {
      for (const options of [undefined, { ...mfa, enabled: false }, { ...mfa, challenge: '' }]) {
        expect(guard('/dashboard', { mfa: options, routeMeta: 'required' })).toEqual({ guarded: true, mfaEnabled: false, mfaRoute: null, mfaMode: false })
        expect(guard('/mfa/challenge', { mfa: options }).mfaRoute).toBeNull()
      }
    })
  })
})

const AUTH_ERROR = { name: 'AuthApiError', message: 'Session not found' }

const jwt = (claims: Record<string, unknown>) => `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`
const verifiedFactor = { id: 'f1', factor_type: 'totp', status: 'verified' }
const browserSession = (aal: string | undefined, factors: unknown[] = []) => ({
  access_token: jwt({ sub: 'user', ...(aal ? { aal } : {}) }),
  user: { factors },
})

function mockClient({
  session = { data: { session: browserSession('aal1') }, error: null },
  user = { data: { user: { factors: [] } }, error: null },
}: { session?: unknown, user?: unknown } = {}) {
  const getSession = vi.fn(async () => session)
  const getUser = vi.fn(async (_jwt?: string) => user)
  const client = { auth: { getUser, getSession } } as unknown as SupabaseClient
  return { client, getUser, getSession }
}

describe('mfaStateFromSession', () => {
  it('returns the empty state without session', () => {
    expect(mfaStateFromSession(null)).toEqual(EMPTY_MFA_STATE)
    expect(mfaStateFromSession(undefined)).toEqual(EMPTY_MFA_STATE)
  })

  it('reads the level from the access token and the factors from the session user', () => {
    expect(mfaStateFromSession(browserSession('aal1') as never)).toEqual(buildMfaState('aal1', false))
    expect(mfaStateFromSession(browserSession('aal1', [verifiedFactor]) as never)).toEqual(buildMfaState('aal1', true))
    expect(mfaStateFromSession(browserSession('aal2', [verifiedFactor]) as never)).toEqual(buildMfaState('aal2', true))
  })

  it('ignores unverified factors', () => {
    const session = browserSession('aal1', [{ ...verifiedFactor, status: 'unverified' }])
    expect(mfaStateFromSession(session as never)).toEqual(buildMfaState('aal1', false))
  })

  it('treats a token without aal claim or an unreadable token as aal1', () => {
    expect(mfaStateFromSession(browserSession(undefined, [verifiedFactor]) as never).currentLevel).toBe('aal1')
    expect(mfaStateFromSession({ access_token: 'not-a-jwt', user: { factors: [verifiedFactor] } } as never)).toEqual(buildMfaState('aal1', true))
    expect(mfaStateFromSession({ access_token: 'a.%%%.c' } as never)).toEqual(buildMfaState('aal1', false))
  })

  it('decodes non-ASCII claims', () => {
    const session = { access_token: jwt({ aal: 'aal2', name: 'Zoë ✓' }), user: { factors: [verifiedFactor] } }
    expect(mfaStateFromSession(session as never).currentLevel).toBe('aal2')
  })
})

describe('resolveClientMfaState', () => {
  it('reads the level from the session, not from the possibly stale claims', async () => {
    // Right after challengeAndVerify() the session is aal2 while useSupabaseUser() still holds the aal1 claims
    const { client } = mockClient({ session: { data: { session: browserSession('aal2', [verifiedFactor]) }, error: null } })
    const state = await resolveClientMfaState(client, { aal: 'aal1' })
    expect(state).toEqual({ currentLevel: 'aal2', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
    expect(resolveMfaRedirect(state, 'optional', false)).toBeNull()
    expect(resolveMfaRedirect(state, 'required', true)).toBeNull()
  })

  it('requires the challenge for an aal1 session with a verified factor, without any request', async () => {
    const { client, getUser } = mockClient({ session: { data: { session: browserSession('aal1', [verifiedFactor]) }, error: null } })
    const state = await resolveClientMfaState(client, { aal: 'aal1' })
    expect(state).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('resolves the session even when the user claims are not loaded yet', async () => {
    const { client } = mockClient({ session: { data: { session: browserSession('aal1', [verifiedFactor]) }, error: null } })
    const state = await resolveClientMfaState(client, null)
    expect(state.currentLevel).toBe('aal1')
    expect(state.nextLevel).toBe('aal2')
  })

  it('returns the empty state without session, whatever the claims say', async () => {
    const { client } = mockClient({ session: { data: { session: null }, error: null } })
    expect(await resolveClientMfaState(client, null)).toEqual(EMPTY_MFA_STATE)
    expect(await resolveClientMfaState(client, { aal: 'aal2' })).toEqual(EMPTY_MFA_STATE)
  })

  it('fails closed when the session cannot be read', async () => {
    const { client } = mockClient({ session: { data: { session: null }, error: AUTH_ERROR } })
    expect(await resolveClientMfaState(client, { aal: 'aal1' })).toEqual(buildFailedMfaState('aal1'))
    expect(await resolveClientMfaState(client, null)).toEqual(EMPTY_MFA_STATE)
  })

  it('fails closed when the lookup throws', async () => {
    const { client, getSession } = mockClient()
    getSession.mockRejectedValueOnce(new Error('boom'))
    expect((await resolveClientMfaState(client, { aal: 'aal1' })).failed).toBe(true)
  })
})

describe('resolveServerMfaState', () => {
  const opts = { verifyFactors: true }

  it('returns the empty state without session', async () => {
    const { client, getUser } = mockClient()
    expect(await resolveServerMfaState(client, null, opts)).toEqual(EMPTY_MFA_STATE)
    expect(getUser).not.toHaveBeenCalled()
  })

  it('does not hit the Auth server for aal2 sessions', async () => {
    const { client, getUser } = mockClient()
    const state = await resolveServerMfaState(client, { aal: 'aal2' }, opts)
    expect(state).toEqual({ currentLevel: 'aal2', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('resolves the verified factors of aal1 sessions from the Auth server', async () => {
    const { client } = mockClient({ user: { data: { user: { factors: [verifiedFactor] } }, error: null } })
    const state = await resolveServerMfaState(client, { aal: 'aal1' }, opts)
    expect(state).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
  })

  it('never reads the session stored in the cookie', async () => {
    const { client, getSession } = mockClient({ user: { data: { user: { factors: [verifiedFactor] } }, error: null } })
    await resolveServerMfaState(client, { aal: 'aal1' }, opts)
    expect(getSession).not.toHaveBeenCalled()
  })

  it('fetches the user for the access token the claims were verified from', async () => {
    const { client, getUser } = mockClient()
    await resolveServerMfaState(client, { aal: 'aal1' }, { ...opts, accessToken: 'verified-token' })
    expect(getUser).toHaveBeenCalledWith('verified-token')
  })

  it('ignores unverified factors', async () => {
    const { client } = mockClient({
      user: { data: { user: { factors: [{ ...verifiedFactor, status: 'unverified' }] } }, error: null },
    })
    const state = await resolveServerMfaState(client, { aal: 'aal1' }, opts)
    expect(state.hasVerifiedFactors).toBe(false)
    expect(state.nextLevel).toBe('aal1')
  })

  it('treats a session without aal claim as aal1', async () => {
    const { client } = mockClient({ user: { data: { user: { factors: [verifiedFactor] } }, error: null } })
    const state = await resolveServerMfaState(client, {}, opts)
    expect(state.currentLevel).toBe('aal1')
    expect(state.nextLevel).toBe('aal2')
  })

  it('leaves the factors unresolved when verifyFactors is disabled', async () => {
    const { client, getUser } = mockClient()
    const state = await resolveServerMfaState(client, { aal: 'aal1' }, { verifyFactors: false })
    expect(state).toEqual({ currentLevel: 'aal1', nextLevel: null, hasVerifiedFactors: null, failed: false })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('fails closed when the user cannot be fetched', async () => {
    const { client } = mockClient({ user: { data: { user: null }, error: AUTH_ERROR } })
    expect(await resolveServerMfaState(client, { aal: 'aal1' }, opts)).toEqual(buildFailedMfaState('aal1'))
  })

  it('fails closed when the request throws', async () => {
    const { client, getUser } = mockClient()
    getUser.mockRejectedValueOnce(new Error('network'))
    expect(await resolveServerMfaState(client, { aal: 'aal1' }, opts)).toEqual(buildFailedMfaState('aal1'))
  })
})

describe('resolveRequestMfaState', () => {
  // The guard documented for server routes
  const rejects = (state: { currentLevel: unknown, nextLevel: unknown }) => state.currentLevel !== 'aal2' && state.nextLevel === 'aal2'

  it('fails closed when the claims cannot be verified (revoked session, Auth server unreachable)', async () => {
    const { client } = mockClient()
    const state = await resolveRequestMfaState(client, async () => {
      throw new Error('Session not found')
    }, { verifyFactors: true })
    expect(state).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: null, failed: true })
    expect(rejects(state)).toBe(true)
  })

  it('fails closed even without factor verification', async () => {
    const { client } = mockClient()
    const state = await resolveRequestMfaState(client, async () => {
      throw new Error('JWKS unreachable')
    }, { verifyFactors: false })
    expect(state.failed).toBe(true)
    expect(rejects(state)).toBe(true)
  })

  it('returns the empty state for requests without session', async () => {
    const { client } = mockClient()
    expect(await resolveRequestMfaState(client, async () => null, { verifyFactors: true })).toEqual(EMPTY_MFA_STATE)
  })

  it('resolves the state from the verified claims', async () => {
    const { client } = mockClient({ user: { data: { user: { factors: [verifiedFactor] } }, error: null } })
    const state = await resolveRequestMfaState(client, async () => ({ aal: 'aal1' }), { verifyFactors: true })
    expect(state).toEqual({ currentLevel: 'aal1', nextLevel: 'aal2', hasVerifiedFactors: true, failed: false })
    expect(rejects(state)).toBe(true)
  })
})
