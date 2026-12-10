import type { AuthenticatorAssuranceLevels } from '@supabase/supabase-js'
import type { ComputedRef, Ref } from 'vue'
import type { MfaState } from '../../types'
import { resolveClientMfaState, resolveServerMfaState } from '../utils/mfa-state'
import { useSupabaseMfaState } from '../utils/mfa-store'
import { useSupabaseClient } from './useSupabaseClient'
import { useSupabaseSession } from './useSupabaseSession'
import { useSupabaseUser } from './useSupabaseUser'
import { computed, useRuntimeConfig } from '#imports'

export interface UseSupabaseMfaReturn {
  /** Raw resolved state. */
  state: Ref<MfaState>
  /** AAL of the current access token. */
  currentLevel: ComputedRef<AuthenticatorAssuranceLevels | null>
  /** Highest AAL the user can reach. */
  nextLevel: ComputedRef<AuthenticatorAssuranceLevels | null>
  /** Whether the user has at least one verified factor (`null` while unresolved). */
  hasVerifiedFactors: ComputedRef<boolean | null>
  /** The state could not be resolved because of an error, it fails closed (`nextLevel` is `'aal2'`). */
  failed: ComputedRef<boolean>
  /** The session completed MFA (`aal2`). */
  isVerified: ComputedRef<boolean>
  /** The session is `aal1` while a verified factor exists, the user has to complete the challenge. */
  needsChallenge: ComputedRef<boolean>
  /**
   * Re-resolve the state from the current session.
   * On the server, `verifyFactors` defaults to the `mfa.verifyFactorsOnServer` option.
   */
  refresh: (options?: { verifyFactors?: boolean }) => Promise<MfaState>
}

/**
 * Reactive Authenticator Assurance Level (AAL) information of the current user.
 * Use it to build the MFA challenge page, step-up UI or custom middleware.
 */
export const useSupabaseMfa = (): UseSupabaseMfaReturn => {
  const config = useRuntimeConfig().public.supabase
  const state = useSupabaseMfaState()
  const user = useSupabaseUser()
  const session = useSupabaseSession()

  const refresh = async (options?: { verifyFactors?: boolean }) => {
    const client = useSupabaseClient()
    // With a session but without verified claims, the session is treated as `aal1` (fails closed)
    const claims = session.value || user.value ? { aal: user.value?.aal } : null

    state.value = import.meta.server
      ? await resolveServerMfaState(client, claims, {
          verifyFactors: options?.verifyFactors ?? config.mfa?.verifyFactorsOnServer ?? true,
          accessToken: session.value?.access_token,
        })
      : await resolveClientMfaState(client, claims)

    return state.value
  }

  const currentLevel = computed(() => state.value.currentLevel)
  const nextLevel = computed(() => state.value.nextLevel)

  return {
    state,
    currentLevel,
    nextLevel,
    hasVerifiedFactors: computed(() => state.value.hasVerifiedFactors),
    failed: computed(() => state.value.failed),
    isVerified: computed(() => currentLevel.value === 'aal2'),
    needsChallenge: computed(() => currentLevel.value === 'aal1' && nextLevel.value === 'aal2'),
    refresh,
  }
}
