import type { RequestEvent } from 'nuxt/server'
import type { MfaState } from '../../../types'
import { resolveRequestMfaState } from '../../utils/mfa-state'
import type { ServerSupabaseMfaOptions } from '../services/serverSupabaseMfa'
import { serverSupabaseClient } from './serverSupabaseClient'
import { serverSupabaseUser } from './serverSupabaseUser'

/**
 * Resolve the Authenticator Assurance Level (AAL) state of the request's session in server routes.
 * The current level is read from the verified JWT claims, the result is cached per request.
 * Fails closed: when the claims or the factors cannot be verified, `failed` is `true` and `nextLevel` is `'aal2'`.
 * A request without session resolves to the empty state, check the authentication separately.
 *
 * The factors are verified by default, independent of the `mfa.verifyFactorsOnServer` option: that option only
 * moves the check of server-rendered pages to the client, a server route has no client to fall back to.
 */
export const serverSupabaseMfa = async (event: RequestEvent, options?: ServerSupabaseMfaOptions): Promise<MfaState> => {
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
