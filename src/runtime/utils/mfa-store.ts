import type { Ref } from 'vue'
import type { MfaState } from '../../types'
import { EMPTY_MFA_STATE } from './mfa'
import { useState } from '#imports'

/**
 * Shared MFA state behind `useSupabaseMfa()`. Internal: it is written by the auth middleware, the client plugin
 * (auth events) and `useSupabaseMfa().refresh()`.
 */
export const useSupabaseMfaState = (): Ref<MfaState> => useState<MfaState>('supabase_mfa', () => ({ ...EMPTY_MFA_STATE }))
