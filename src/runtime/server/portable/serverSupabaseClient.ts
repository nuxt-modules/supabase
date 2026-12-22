import type { SupabaseClient } from '@supabase/supabase-js'
import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import { useRuntimeConfig, type RequestEvent } from 'nuxt/server'
import { fetchWithRetry } from '../../utils/fetch-retry'
import { withTimezoneHeader } from '../../utils/timezone'
import { getCookieHeader, setCookies } from './cookies'
import type { Database } from '#build/types/supabase-database'

export const serverSupabaseClient: <T = Database>(
  event: RequestEvent,
) => Promise<SupabaseClient<T>> = async <T = Database>(event: RequestEvent) => {
  // No need to recreate client if exists in request context
  if (!event.context._supabaseClient) {
    // get settings from runtime config
    const {
      url,
      key,
      cookiePrefix,
      cookieOptions,
      clientOptions: { auth = {}, global = {} },
      timezone,
    } = useRuntimeConfig().public.supabase

    event.context._supabaseClient = createServerClient(url, key, {
      auth,
      cookies: {
        getAll: () => parseCookieHeader(getCookieHeader(event) ?? ''),
        setAll: (cookies, headers) => setCookies(event, cookies, headers),
      },
      cookieOptions: {
        ...cookieOptions,
        name: cookiePrefix,
      },
      global: {
        fetch: fetchWithRetry,
        ...global,
        headers: withTimezoneHeader(global.headers, timezone),
      },
    })
  }

  return event.context._supabaseClient as SupabaseClient<T>
}
