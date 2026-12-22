import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchWithRetry } from '../utils/fetch-retry'
import { withTimezoneHeader } from '../utils/timezone'
// The module points this alias to the helpers of the host's server runtime
import { serverSupabaseUser, serverSupabaseSession } from '#supabase/server'
import { getCookieHeader, setCookies } from '#supabase/server/cookies'
import { useSupabaseSession } from '../composables/useSupabaseSession'
import { useSupabaseUser } from '../composables/useSupabaseUser'
import { needsFactorsForDecision, resolveAuthGuard } from '../utils/mfa'
import { resolveServerMfaState } from '../utils/mfa-state'
import { useSupabaseMfaState } from '../utils/mfa-store'
import { defineNuxtPlugin, useRequestEvent, useRoute, useRuntimeConfig } from '#imports'
import type { CookieOptions, Plugin } from '#app'

export default defineNuxtPlugin({
  name: 'supabase',
  enforce: 'pre',
  async setup({ provide }) {
    const {
      url,
      key,
      cookiePrefix,
      useSsrCookies,
      cookieOptions,
      clientOptions,
      mfa,
      redirectOptions,
      timezone,
    } = useRuntimeConfig().public.supabase

    const event = useRequestEvent()!

    const client = createServerClient(url, key, {
      ...clientOptions,
      cookies: {
        getAll: () => parseCookieHeader(getCookieHeader(event) ?? ''),
        setAll: (
          cookies: { name: string, value: string, options: CookieOptions }[],
          headers: Record<string, string>,
        ) => setCookies(event, cookies, headers),
      },
      cookieOptions: {
        ...cookieOptions,
        name: cookiePrefix,
      },
      global: {
        fetch: fetchWithRetry,
        ...clientOptions.global,
        headers: withTimezoneHeader(clientOptions.global?.headers, timezone),
      },
    })

    provide('supabase', { client })

    // Initialize user and session states if available.
    if (useSsrCookies) {
      const [cookieSession, user] = await Promise.all([
        serverSupabaseSession(event).catch(() => null),
        serverSupabaseUser(event).catch(() => null),
      ])

      // The session is read from the cookie without verifying its token, only the claims are verified.
      // A session without verified claims counts as signed out, so a forged cookie never passes the auth redirect.
      const session = user ? cookieSession : null

      useSupabaseSession().value = session
      useSupabaseUser().value = user

      if (session && mfa.enabled) {
        const { path, meta } = useRoute()
        const { mfaRoute, mfaMode } = resolveAuthGuard({ path, routeMeta: meta.supabaseMfa, redirectOptions, mfa })
        const needsFactors = mfaMode && needsFactorsForDecision(mfaMode, !!mfa.enroll)
        useSupabaseMfaState().value = await resolveServerMfaState(client, { aal: user?.aal }, {
          accessToken: session.access_token,
          verifyFactors: !!mfaRoute || (needsFactors && mfa.verifyFactorsOnServer),
        })
      }
    }
  },
}) as Plugin<{ client: SupabaseClient }>
