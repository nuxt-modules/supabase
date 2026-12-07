import { createBrowserClient } from '@supabase/ssr'
import {
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
  createClient,
} from '@supabase/supabase-js'
import { fetchWithRetry } from '../utils/fetch-retry'
import { withTimezoneHeader } from '../utils/timezone'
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

    // Restore session and user state from storage before auth middleware runs,
    // when not already hydrated by the server plugin (covers SPA mode).
    if (!currentSession.value) {
      const { data } = await client.auth.getSession()
      if (data.session) {
        currentSession.value = data.session
        const { data: claimsData } = await client.auth.getClaims()
        currentUser.value = claimsData?.claims ?? null
      }
    }

    // Populate user before each page load to ensure the user state is correctly set before the page is rendered
    nuxtApp.hook('page:start', async () => {
      const { data } = await client.auth.getClaims()
      currentUser.value = data?.claims ?? null
    })

    // Updates the session and user states through auth events
    client.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      // Keep the MFA state in sync with the session on every change (sign in, sign out, token refresh, verified
      // challenge, ...), so it never outlives the session it was resolved for. The initial session is left to the
      // server and the auth middleware, and the state the server rendered with is kept until the app is hydrated.
      const hydrating = !!nuxtApp.isHydrating && !!nuxtApp.payload.serverRendered
      if (!session || (event !== 'INITIAL_SESSION' && !hydrating)) {
        currentMfa.value = mfaStateFromSession(session)
      }

      if (JSON.stringify(currentSession.value) !== JSON.stringify(session)) {
        currentSession.value = session
        if (session?.user) {
          client.auth.getClaims(session.access_token).then(({ data }) => {
            currentUser.value = data?.claims ?? null
          })
        }
        else {
          currentUser.value = null
        }
      }
    })
  },
}) as Plugin<{ client: SupabaseClient }>
