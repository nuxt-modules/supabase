import type { AuthenticatorAssuranceLevels } from '@supabase/supabase-js'
import type { MfaMode, MfaOptions, MfaState, RedirectOptions } from '../../types'
import { isRedirectTarget, matchesAnyPattern, matchesAnyPatternLoose } from './route-match'

export type MfaRoute = 'challenge' | 'enroll'

/**
 * JWTs without an `aal` claim are at the `aal1` level.
 * @see https://supabase.com/docs/guides/auth/auth-mfa
 */
export function normalizeAal(aal: unknown): AuthenticatorAssuranceLevels {
  return aal === 'aal2' ? 'aal2' : 'aal1'
}

export const EMPTY_MFA_STATE: Readonly<MfaState> = Object.freeze({
  currentLevel: null,
  nextLevel: null,
  hasVerifiedFactors: null,
  failed: false,
})

/**
 * Build the AAL state from the `aal` claim and the (optionally resolved) verified factors.
 */
export function buildMfaState(aal: unknown, hasVerifiedFactors: boolean | null): MfaState {
  const currentLevel = normalizeAal(aal)
  return {
    currentLevel,
    hasVerifiedFactors,
    nextLevel: hasVerifiedFactors === null
      ? null
      : hasVerifiedFactors ? 'aal2' : currentLevel,
    failed: false,
  }
}

/**
 * State used when the session or the factors could not be verified because of an error.
 * Fails closed: the session is treated as one that still has to reach `aal2`.
 */
export function buildFailedMfaState(aal?: unknown): MfaState {
  return {
    currentLevel: normalizeAal(aal),
    nextLevel: 'aal2',
    hasVerifiedFactors: null,
    failed: true,
  }
}

/**
 * Whether the state was resolved against the Auth server (verified factors or a failed lookup).
 * A state that only carries the level (`hasVerifiedFactors: null`) leaves the factor check to the client.
 */
export function isAuthoritativeMfaState(state: Pick<MfaState, 'hasVerifiedFactors' | 'failed'>): boolean {
  return state.hasVerifiedFactors !== null || state.failed
}

/**
 * Resolve the effective enforcement mode for a route, taking the `supabaseMfa` page meta into account.
 * Returns `false` when the route must not be checked.
 */
export function resolveMfaMode(globalMode: MfaMode, routeMeta: unknown): MfaMode | false {
  if (routeMeta === false) return false
  if (routeMeta === 'optional' || routeMeta === 'required') return routeMeta
  return globalMode
}

export interface AuthGuardInput {
  path: string
  /** `supabaseMfa` page meta of the target route. */
  routeMeta?: unknown
  redirectOptions: Pick<RedirectOptions, 'login' | 'callback' | 'include' | 'exclude'>
  mfa?: Partial<MfaOptions>
}

export interface AuthGuard {
  /** The route is covered by the login redirect: inside `include` and not a `login`, `callback` or excluded route. */
  guarded: boolean
  /** The MFA enforcement is active (`mfa.enabled` with a `challenge` route). */
  mfaEnabled: boolean
  /** The route is the MFA `challenge` or `enroll` route, they are never redirected to themselves. */
  mfaRoute: MfaRoute | null
  /** Effective MFA mode of the route, `false` when the level is not enforced there. */
  mfaMode: MfaMode | false
}

/**
 * Classify a route for the auth middleware. Pure, so the precedence of the options stays testable:
 * the MFA routes are detected first (independent of `include`/`exclude`), the MFA level is only enforced on
 * guarded routes that are neither excluded through `mfa.exclude` nor opted out with `supabaseMfa: false`.
 */
export function resolveAuthGuard({ path, routeMeta, redirectOptions, mfa }: AuthGuardInput): AuthGuard {
  const { login, callback, include, exclude } = redirectOptions

  // A miss on `include` leaves the page unprotected, so it also matches the other spellings the router resolves to it.
  const included = !include?.length || matchesAnyPatternLoose(path, include)
  // An overmatch on the patterns below lifts a protection, so they stay exact: `login`, `callback`, `exclude` and `mfa.*`.
  const guarded = included && !isRedirectTarget(path, login) && !matchesAnyPattern(path, [login, callback, ...(exclude ?? [])])

  const mfaEnabled = !!mfa?.enabled && !!mfa.challenge
  const mfaRoute: MfaRoute | null = !mfaEnabled
    ? null
    : matchesAnyPattern(path, [mfa.challenge])
      ? 'challenge'
      : matchesAnyPattern(path, [mfa.enroll]) ? 'enroll' : null

  const enforced = mfaEnabled && guarded && !mfaRoute && !matchesAnyPattern(path, mfa.exclude ?? [])
  // An unknown mode is treated as the strict one
  const globalMode: MfaMode = mfa?.mode === undefined || mfa.mode === 'optional' ? 'optional' : 'required'

  return {
    guarded,
    mfaEnabled,
    mfaRoute,
    mfaMode: enforced ? resolveMfaMode(globalMode, routeMeta) : false,
  }
}

/**
 * Whether the verified factors are needed to take the redirect decision.
 * `required` mode without a dedicated `enroll` route only needs the `aal` claim.
 */
export function needsFactorsForDecision(mode: MfaMode, hasEnrollRoute: boolean): boolean {
  return mode === 'optional' || hasEnrollRoute
}

/**
 * Decide where an authenticated user has to be redirected on an enforced route.
 *
 * - `aal2` sessions are never redirected.
 * - `optional`: redirect to `challenge` only when the session has to reach `aal2` (`nextLevel === 'aal2'`),
 *   which is the case when a verified factor exists or when the factors could not be resolved (`failed`, fail closed).
 *   Unresolved factors without an error (`nextLevel === null`, server check skipped) do not redirect.
 * - `required`: redirect to `challenge`, or to `enroll` when the user has no verified factor and an `enroll` route exists.
 */
export function resolveMfaRedirect(
  state: Pick<MfaState, 'currentLevel' | 'nextLevel' | 'hasVerifiedFactors'>,
  mode: MfaMode,
  hasEnrollRoute: boolean,
): MfaRoute | null {
  if (normalizeAal(state.currentLevel) === 'aal2') return null

  if (mode === 'optional') {
    return state.nextLevel === 'aal2' ? 'challenge' : null
  }

  if (state.hasVerifiedFactors === false && hasEnrollRoute) return 'enroll'
  return 'challenge'
}

/**
 * Send a user who landed on the wrong MFA route to the right one:
 *
 * - `challenge` without any verified factor: there is nothing to challenge, the user has to `enroll` first.
 * - `enroll` on an `aal1` session that already has a verified factor: Supabase Auth only accepts a new factor from an
 *   `aal2` session, the user has to complete the `challenge` first.
 *
 * Only decided on resolved factors, an unknown or failed state never redirects.
 */
export function resolveMfaRouteRedirect(
  state: Pick<MfaState, 'currentLevel' | 'hasVerifiedFactors'>,
  route: MfaRoute,
  hasEnrollRoute: boolean,
): MfaRoute | null {
  if (normalizeAal(state.currentLevel) === 'aal2') return null
  if (route === 'challenge' && hasEnrollRoute && state.hasVerifiedFactors === false) return 'enroll'
  if (route === 'enroll' && state.hasVerifiedFactors === true) return 'challenge'
  return null
}
