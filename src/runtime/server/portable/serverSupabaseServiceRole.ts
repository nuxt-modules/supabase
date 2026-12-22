import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@supabase/supabase-js'
import { useRuntimeConfig, type RequestEvent } from 'nuxt/server'
import { fetchWithRetry } from '../../utils/fetch-retry'
import type { Database } from '#build/types/supabase-database'
import type { ModuleOptions } from '../../../module'

export const serverSupabaseServiceRole: <T = Database>(event: RequestEvent) => SupabaseClient<T> = <T = Database>(event: RequestEvent) => {
  const config = useRuntimeConfig()
  const secretKey = (config.supabase as ModuleOptions).secretKey
  const serviceKey = (config.supabase as ModuleOptions).serviceKey
  const url = config.public.supabase.url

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
      global: {
        fetch: fetchWithRetry,
      },
    })
  }

  return event.context._supabaseServiceRole as SupabaseClient<T>
}
