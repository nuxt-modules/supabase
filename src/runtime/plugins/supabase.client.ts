import { createBrowserClient } from '@supabase/ssr'
import {
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
  createClient,
} from '@supabase/supabase-js'
import { fetchWithRetry } from '../utils/fetch-retry'
import { withTimezoneHeader } from '../utils/timezone'
import { isAuthoritativeMfaState } from '../utils/mfa'
import { mfaStateFromSession } from '../utils/mfa-state'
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

    // Auth reads can reject: a token refresh that cannot be saved (e.g. full storage) throws, and so does every auth
    // error with `auth.throwOnError`. Treat a rejection like the error result it stands for, so that plugin setup, page
    // hooks and auth events always finish. The server plugin does the same. If the session changed during the read, a
    // newer read owns the user state, so a late rejection keeps it.
    const readClaims = (jwt?: string) => {
      const token = currentSession.value?.access_token
      return client.auth.getClaims(jwt).then(
        ({ data }) => data?.claims ?? null,
        () => (currentSession.value?.access_token === token ? null : currentUser.value),
      )
    }

    // The SSR session omits the user. INITIAL_SESSION can supply the factors before or after hydration.
    const restoreMfa = () => {
      if (mfa.enabled && !isAuthoritativeMfaState(currentMfa.value)) {
        currentMfa.value = mfaStateFromSession(currentSession.value)
      }
    }

    // Restore session and user state from storage before auth middleware runs,
    // when not already hydrated by the server plugin (covers SPA mode).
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

    // Updates the session and user states through auth events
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
  },
}) as Plugin<{ client: SupabaseClient }>
