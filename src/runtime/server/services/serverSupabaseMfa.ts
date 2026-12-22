import type { ServerEvent } from '#supabase/server-adapter'
import type { MfaState } from '../../../types'
import { resolveRequestMfaState } from '../../utils/mfa-state'
import { serverSupabaseClient } from './serverSupabaseClient'
import { serverSupabaseUser } from './serverSupabaseUser'

export interface ServerSupabaseMfaOptions {
  /**
   * Fetch the authenticated user from Supabase Auth to resolve the verified factors of an `aal1` session.
   * Disable it only when the route requires `aal2` from everyone and checks `currentLevel` alone.
   * @default true
   */
  verifyFactors?: boolean
}

/**
 * Resolve the Authenticator Assurance Level (AAL) state of the request's session in server routes.
 * The current level is read from the verified JWT claims, the result is cached per request.
 * Fails closed: when the claims or the factors cannot be verified, `failed` is `true` and `nextLevel` is `'aal2'`.
 * A request without session resolves to the empty state, check the authentication separately.
 *
 * The factors are verified by default, independent of the `mfa.verifyFactorsOnServer` option: that option only
 * moves the check of server-rendered pages to the client, a server route has no client to fall back to.
 */
export const serverSupabaseMfa = async (event: ServerEvent, options?: ServerSupabaseMfaOptions): Promise<MfaState> => {
  const verifyFactors = options?.verifyFactors ?? true
  const cacheKey = verifyFactors ? '_supabaseMfaVerified' : '_supabaseMfa'

  if (!event.context[cacheKey]) {
    event.context[cacheKey] = (async () => {
      const client = await serverSupabaseClient(event)
      // `serverSupabaseUser` throws when the claims cannot be verified, which fails closed
      return resolveRequestMfaState(client, () => serverSupabaseUser(event), { verifyFactors })
    })()
  }

  return event.context[cacheKey] as Promise<MfaState>
}
