import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@supabase/supabase-js'
import { fetchWithRetry } from '../../utils/fetch-retry'
import { getRuntimeConfig, type ServerEvent } from '#supabase/server-adapter'
import type { Database } from '#build/types/supabase-database'
import type { ModuleOptions } from '../../../module'

export const serverSupabaseServiceRole: <T = Database>(event: ServerEvent) => SupabaseClient<T> = <T = Database>(event: ServerEvent) => {
  const config = getRuntimeConfig(event)
  const secretKey = (config.supabase as ModuleOptions).secretKey
  const serviceKey = (config.supabase as ModuleOptions).serviceKey
  const { url, clientOptions: { db } } = config.public.supabase

  const serverKey = secretKey || serviceKey

  // Make sure a server key is set
  if (!serverKey) {
    throw new Error('Missing server key. Set `NUXT_SUPABASE_SECRET_KEY` in your environment variables.')
  }

  // No need to recreate client if exists in request context
  if (!event.context._supabaseServiceRole) {
    event.context._supabaseServiceRole = createClient(url, serverKey, {
      auth: {
        detectSessionInUrl: false,
        persistSession: false,
        autoRefreshToken: false,
      },
      // Only `db`, custom `auth` options or an `Authorization` header must not replace the secret key
      db,
      global: {
        fetch: fetchWithRetry,
      },
    })
  }

  return event.context._supabaseServiceRole as SupabaseClient<T>
}
