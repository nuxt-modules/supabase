import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { MfaState } from '../../types'
import { EMPTY_MFA_STATE, buildFailedMfaState, buildMfaState, normalizeAal } from './mfa'

/**
 * Claims of the current session, `null` when there is no session.
 * A session whose claims do not carry an `aal` claim is treated as `aal1`.
 */
export type MfaSessionClaims = { aal?: unknown } | null

type SessionLike = Pick<Session, 'access_token'> & { user?: Pick<Session['user'], 'factors'> | null }

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), char => char.charCodeAt(0))
    const claims = JSON.parse(new TextDecoder().decode(bytes))
    return claims && typeof claims === 'object' ? claims : null
  }
  catch {
    return null
  }
}

/**
 * Derive the AAL state from a session held by the browser client, without any request.
 *
 * Same derivation as `auth.mfa.getAuthenticatorAssuranceLevel()`: the level is the `aal` claim of the access token and
 * `aal2` is reachable when the session's user has a verified factor. It is synchronous so it can run inside
 * `onAuthStateChange`, where calling other Auth methods would wait on the lock held by the emitting call.
 *
 * Client only: the session of a browser belongs to its user. On the server the cookie is untrusted input, use
 * `resolveServerMfaState()` there.
 */
export function mfaStateFromSession(session: SessionLike | null | undefined): MfaState {
  if (!session?.access_token) return { ...EMPTY_MFA_STATE }

  const hasVerifiedFactors = (session.user?.factors ?? []).some(factor => factor.status === 'verified')
  return buildMfaState(decodeJwtPayload(session.access_token)?.aal, hasVerifiedFactors)
}

/**
 * Resolve the AAL state in the browser from the current session of the client (local, no request unless the access
 * token has to be refreshed). It always reflects the latest session, also right after `challengeAndVerify()` while the
 * `useSupabaseUser()` claims are still being refreshed.
 *
 * When the session cannot be read, the state falls back to `claims` and fails closed.
 */
export async function resolveClientMfaState(client: SupabaseClient, claims: MfaSessionClaims): Promise<MfaState> {
  const { data, error } = await client.auth.getSession().catch(() => ({ data: { session: null }, error: true }))

  if (error) {
    if (!claims) return { ...EMPTY_MFA_STATE }
    const level = normalizeAal(claims.aal)
    return level === 'aal2' ? buildMfaState(level, true) : buildFailedMfaState(level)
  }

  return mfaStateFromSession(data.session)
}

export interface ResolveServerMfaStateOptions {
  /**
   * Fetch the authenticated user from Supabase Auth (`auth.getUser()`) to read the verified factors of an `aal1`
   * session. The user object stored in the session cookie is not authenticated and is never used.
   * When `false`, the factors stay unresolved (`null`).
   */
  verifyFactors: boolean
  /**
   * Access token the claims were verified from. When set, the user is fetched for exactly this token instead of the
   * token the client reads from the request cookies.
   */
  accessToken?: string
}

/**
 * Resolve the AAL state on the server from the verified claims of the request's session.
 *
 * When the factor lookup fails (revoked session, Auth server unreachable, rate limited, ...) the state fails closed
 * (`failed: true`, `nextLevel: 'aal2'`), so an `aal1` session is never granted access it could not prove.
 */
export async function resolveServerMfaState(
  client: Pick<SupabaseClient, 'auth'>,
  claims: MfaSessionClaims,
  { verifyFactors, accessToken }: ResolveServerMfaStateOptions,
): Promise<MfaState> {
  if (!claims) return { ...EMPTY_MFA_STATE }

  const currentLevel = normalizeAal(claims.aal)

  // An `aal2` session proves a verified factor exists, no need to hit the Auth server.
  if (currentLevel === 'aal2') {
    return buildMfaState(currentLevel, true)
  }

  if (!verifyFactors) {
    return buildMfaState(currentLevel, null)
  }

  const { data, error } = await client.auth.getUser(accessToken).catch(() => ({ data: { user: null }, error: true }))
  if (error || !data.user) {
    return buildFailedMfaState(currentLevel)
  }

  const hasVerifiedFactors = (data.user.factors ?? []).some(factor => factor.status === 'verified')
  return buildMfaState(currentLevel, hasVerifiedFactors)
}

/**
 * Resolve the AAL state of a server request whose claims still have to be verified.
 *
 * `loadClaims` returns the verified claims of the request's session (`null` without session) and throws when they
 * could not be verified (revoked session, Auth server or JWKS unreachable, ...). A verification error fails closed,
 * only a request without any session yields the empty state.
 */
export async function resolveRequestMfaState(
  client: SupabaseClient,
  loadClaims: () => Promise<MfaSessionClaims>,
  options: ResolveServerMfaStateOptions,
): Promise<MfaState> {
  let claims: MfaSessionClaims
  try {
    claims = await loadClaims()
  }
  catch {
    return buildFailedMfaState()
  }

  return resolveServerMfaState(client, claims, options)
}
