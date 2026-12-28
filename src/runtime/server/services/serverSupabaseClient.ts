import type { SupabaseClient } from '@supabase/supabase-js'
import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import { fetchWithRetry } from '../../utils/fetch-retry'
import { withTimezoneHeader } from '../../utils/timezone'
import { useRequestCache } from '../utils/request-cache'
import type { CookieOptions } from '#app'
import { getCookieHeader, getRuntimeConfig, setCookies, type ServerEvent } from '#supabase/server-adapter'
import type { Database } from '#build/types/supabase-database'

export const serverSupabaseClient: <T = Database>(
  event: ServerEvent,
) => Promise<SupabaseClient<T>> = async <T = Database>(event: ServerEvent) => {
  const cache = useRequestCache(event)

  // No need to recreate the client if the request has one
  if (!cache.client) {
    // get settings from runtime config
    const {
      url,
      key,
      cookiePrefix,
      cookieOptions,
      clientOptions: { auth = {}, db, global = {} },
      timezone,
    } = getRuntimeConfig(event).public.supabase

    cache.client = createServerClient(url, key, {
      auth,
      db,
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
        ...global,
        headers: withTimezoneHeader(global.headers, timezone),
      },
    })
  }

  return cache.client as SupabaseClient<T>
}
