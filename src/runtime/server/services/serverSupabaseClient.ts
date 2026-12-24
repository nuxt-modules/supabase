import type { SupabaseClient } from '@supabase/supabase-js'
import { createServerClient, parseCookieHeader } from '@supabase/ssr'
import { fetchWithRetry } from '../../utils/fetch-retry'
import { withTimezoneHeader } from '../../utils/timezone'
import type { CookieOptions } from '#app'
import { getCookieHeader, getRuntimeConfig, setCookies, type ServerEvent } from '#supabase/server-adapter'
import type { Database } from '#build/types/supabase-database'

export const serverSupabaseClient: <T = Database>(
  event: ServerEvent,
) => Promise<SupabaseClient<T>> = async <T = Database>(event: ServerEvent) => {
  // No need to recreate client if exists in request context
  if (!event.context._supabaseClient) {
    // get settings from runtime config
    const {
      url,
      key,
      cookiePrefix,
      cookieOptions,
      clientOptions: { auth = {}, db, global = {} },
      timezone,
    } = getRuntimeConfig(event).public.supabase

    event.context._supabaseClient = createServerClient(url, key, {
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

  return event.context._supabaseClient as SupabaseClient<T>
}
