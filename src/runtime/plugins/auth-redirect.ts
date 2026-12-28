import { useSupabaseCookieRedirect } from '../composables/useSupabaseCookieRedirect'
import { useSupabaseSession } from '../composables/useSupabaseSession'
import { useSupabaseUser } from '../composables/useSupabaseUser'
import { useSupabaseClient } from '../composables/useSupabaseClient'
import {
  EMPTY_MFA_STATE,
  isAuthoritativeMfaState,
  needsFactorsForDecision,
  resolveAuthGuard,
  resolveMfaRedirect,
  resolveMfaRouteRedirect,
  type AuthGuard,
  type MfaRoute,
} from '../utils/mfa'
import { isLocalPath } from '../utils/redirect-path'
import { resolveClientMfaState, resolveServerMfaState } from '../utils/mfa-state'
import { useSupabaseMfaState } from '../utils/mfa-store'
import type { MfaOptions } from '../../types'
import type { Plugin } from '#app'
import { defineNuxtPlugin, addRouteMiddleware, defineNuxtRouteMiddleware, useRuntimeConfig, navigateTo, useNuxtApp, useRouter, watch } from '#imports'
import type { RouteLocationNormalized } from '#vue-router'

/**
 * Resolve the MFA state of an authenticated navigation and return the MFA route the user has to be sent to, if any.
 */
async function enforceMfa(guard: AuthGuard, mfa: MfaOptions): Promise<MfaRoute | null> {
  const nuxtApp = useNuxtApp()
  const session = useSupabaseSession()
  const user = useSupabaseUser()
  const state = useSupabaseMfaState()
  const hasEnrollRoute = !!mfa.enroll

  // `null` user claims with a session: the claims could not be verified, treated as `aal1` (fails closed)
  const claims = { aal: user.value?.aal }
  // On the server the `aal` claim is verified and the factors are fetched for the token it was read from. On the client
  // the claims in `useSupabaseUser()` can lag behind the session, so the state is always read from the session itself.
  const resolveState = (verifyFactors: boolean) => import.meta.server
    ? resolveServerMfaState(useSupabaseClient(), claims, { verifyFactors, accessToken: session.value?.access_token })
    : resolveClientMfaState(useSupabaseClient(), claims)

  // While hydrating, the state the server rendered with is kept: recomputing it from the browser session would cause
  // a hydration mismatch.
  const hydrating = import.meta.client && !!nuxtApp.isHydrating && !!nuxtApp.payload.serverRendered
  // A state resolved against the Auth server settles the decision and is not resolved twice: on the server for the
  // redirects followed within the same request (the state lives for one request), on the client while hydrating.
  const keepServerState = (import.meta.server || hydrating) && isAuthoritativeMfaState(state.value)

  // The MFA routes are never redirected to themselves. The factors are always resolved there, so the pages render
  // with the complete state and a user who landed on the wrong one is sent to the other.
  if (guard.mfaRoute) {
    if (!keepServerState) {
      state.value = await resolveState(true)
    }
    return resolveMfaRouteRedirect(state.value, guard.mfaRoute, hasEnrollRoute)
  }

  // The level is not enforced on this route: keep the state in sync with the session, without any Auth server request
  if (!guard.mfaMode) {
    if (!hydrating) {
      state.value = await resolveState(false)
    }
    return null
  }

  if (!keepServerState) {
    state.value = await resolveState(mfa.verifyFactorsOnServer && needsFactorsForDecision(guard.mfaMode, hasEnrollRoute))
  }
  return resolveMfaRedirect(state.value, guard.mfaMode, hasEnrollRoute)
}

export default defineNuxtPlugin({
  name: 'auth-redirect',
  setup() {
    addRouteMiddleware(
      'global-auth',
      defineNuxtRouteMiddleware(async (to: RouteLocationNormalized) => {
        const config = useRuntimeConfig().public.supabase
        const { login, cookieRedirect, saveRedirectToCookie } = config.redirectOptions
        const mfa = config.mfa

        const guard = resolveAuthGuard({
          path: to.path,
          routeMeta: to.meta.supabaseMfa,
          redirectOptions: config.redirectOptions,
          mfa,
        })

        const redirectTo = (path: string) => {
          // Save the requested path to the redirect cookie if enabled, so the login or challenge page can send the
          // user back. The MFA routes are no destination.
          if ((cookieRedirect || saveRedirectToCookie) && !guard.mfaRoute) {
            useSupabaseCookieRedirect().path.value = isLocalPath(to.fullPath) ? to.fullPath : null
          }
          return navigateTo(path)
        }

        const session = useSupabaseSession()
        if (!session.value) {
          if (guard.mfaEnabled) {
            useSupabaseMfaState().value = { ...EMPTY_MFA_STATE }
          }

          // Redirect to the login route on guarded routes. A `required` MFA route needs an `aal2` session, so it needs
          // a session even when the login redirect is disabled.
          if (guard.guarded && (config.redirect || guard.mfaMode === 'required')) {
            return redirectTo(login)
          }
          return
        }

        // MFA (Authenticator Assurance Level) enforcement
        if (!guard.mfaEnabled) {
          return
        }

        const target = await enforceMfa(guard, mfa)
        if (!target) {
          return
        }

        return redirectTo(target === 'enroll' && mfa.enroll ? mfa.enroll : mfa.challenge)
      }),
      { global: true },
    )

    // Re-run the middleware on the current route when the session ends, so an open page doesn't stay on screen
    if (import.meta.client && useRuntimeConfig().public.supabase.redirectOptions.redirectOnSignOut) {
      const router = useRouter()
      watch(useSupabaseSession(), (session, previous) => {
        if (previous && !session) {
          const { path, query, hash } = router.currentRoute.value
          navigateTo({ path, query, hash, force: true })
        }
      })
    }
  },
}) as Plugin
