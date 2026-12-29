import { createBrowserClient } from '@supabase/ssr'
import {
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
  createClient,
  isAuthRetryableFetchError,
} from '@supabase/supabase-js'
import { fetchWithRetry } from '../utils/fetch-retry'
import { withTimezoneHeader } from '../utils/timezone'
import { isAuthoritativeMfaState } from '../utils/mfa'
import { decodeJwtPayload, mfaStateFromSession } from '../utils/mfa-state'
import { useSupabaseMfaState } from '../utils/mfa-store'
import { useSupabaseSession } from '../composables/useSupabaseSession'
import { useSupabaseUser } from '../composables/useSupabaseUser'
import type { Plugin } from '#app'
import { defineNuxtPlugin, useRuntimeConfig, useNuxtApp } from '#imports'

export default defineNuxtPlugin({
  name: 'supabase',
  enforce: 'pre',
  async setup({ provide }) {
    const nuxtApp = useNuxtApp()
    const {
      url,
      key,
      cookieOptions,
      cookiePrefix,
      useSsrCookies,
      mfa,
      clientOptions,
      timezone,
    } = useRuntimeConfig().public.supabase

    const globalOptions = {
      fetch: fetchWithRetry,
      ...clientOptions.global,
      headers: withTimezoneHeader(
        clientOptions.global?.headers,
        timezone === 'browser' ? Intl.DateTimeFormat().resolvedOptions().timeZone : timezone,
      ),
    }

    let client

    if (useSsrCookies) {
      client = createBrowserClient(url, key, {
        ...clientOptions,
        cookieOptions: {
          ...cookieOptions,
          name: cookiePrefix,
        },
        isSingleton: true,
        global: globalOptions,
      })
    }
    else {
      client = createClient(url, key, {
        ...clientOptions,
        global: globalOptions,
      })
    }

    provide('supabase', { client })

    const currentSession = useSupabaseSession()
    const currentUser = useSupabaseUser()
    const currentMfa = useSupabaseMfaState()
    const isHydrating = () => nuxtApp.isHydrating && nuxtApp.payload.serverRendered

    // A temporary Auth failure says nothing about the user, so keep the verified claims until they expire.
    // They still have to belong to the user of the session, someone else can have signed in since.
    const keepVerifiedUser = () => {
      const claims = currentUser.value
      const token = currentSession.value?.access_token
      return claims && token && claims.exp > Date.now() / 1000 && decodeJwtPayload(token)?.sub === claims.sub ? claims : null
    }

    // Auth reads reject on full storage or with `auth.throwOnError`, so treat a rejection as no user.
    // A late rejection keeps the user of a newer session.
    const readClaims = (jwt?: string) => {
      const token = currentSession.value?.access_token
      return client.auth.getClaims(jwt).then(
        ({ data, error }) => isAuthRetryableFetchError(error) ? keepVerifiedUser() : data?.claims ?? null,
        (error) => {
          if (isAuthRetryableFetchError(error)) return keepVerifiedUser()
          return currentSession.value?.access_token === token ? null : currentUser.value
        },
      )
    }

    // The SSR session omits the user. INITIAL_SESSION can supply the factors before or after hydration.
    const restoreMfa = () => {
      if (mfa.enabled && !isAuthoritativeMfaState(currentMfa.value)) {
        currentMfa.value = mfaStateFromSession(currentSession.value)
      }
    }

    const initializeAuth = async () => {
      if (!currentSession.value) {
        const { data } = await client.auth.getSession().catch(() => ({ data: { session: null } }))
        if (data.session) {
          currentSession.value = data.session
          currentUser.value = await readClaims()
        }
      }

      if (isHydrating()) {
        nuxtApp.hook('app:suspense:resolve', () => {
          if (currentSession.value && 'user' in currentSession.value) restoreMfa()
        })
      }
      else if (currentSession.value) restoreMfa()

      // Populate user before each page load to ensure the user state is correctly set before the page is rendered
      nuxtApp.hook('page:start', async () => {
        currentUser.value = await readClaims()
      })

      client.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
        // Keep the server's MFA state during hydration.
        if (!session || (event !== 'INITIAL_SESSION' && !isHydrating())) {
          currentMfa.value = mfaStateFromSession(session)
        }

        if (JSON.stringify(currentSession.value) !== JSON.stringify(session)) {
          currentSession.value = session
          if (session?.user) {
            readClaims(session.access_token).then((claims) => {
              currentUser.value = claims
            })
          }
          else {
            currentUser.value = null
          }
        }

        if (event === 'INITIAL_SESSION' && !isHydrating()) restoreMfa()
      })
    }

    // ISR renders anonymously. Even INITIAL_SESSION must wait until Vue has hydrated that markup.
    if (isHydrating() && nuxtApp.payload.state.supabaseIsr) {
      let initialized: Promise<void> | undefined
      const initializeOnce = () => initialized ??= initializeAuth()
      nuxtApp.hook('app:suspense:resolve', initializeOnce)
      // A navigation can start before that, its middleware needs the session. The initial navigation is done by now.
      nuxtApp.hook('app:beforeMount', () => {
        nuxtApp.hook('page:loading:start', initializeOnce)
      })
    }
    else {
      await initializeAuth()
    }
  },
}) as Plugin<{ client: SupabaseClient }>
