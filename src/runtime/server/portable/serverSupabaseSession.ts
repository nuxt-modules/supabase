import type { Session } from '@supabase/supabase-js'
import { createError, type RequestEvent } from 'nuxt/server'
import { serverSupabaseClient } from './serverSupabaseClient'

export const serverSupabaseSession = async (event: RequestEvent): Promise<Omit<Session, 'user'> | null> => {
  const client = await serverSupabaseClient(event)

  const { data: { session }, error } = await client.auth.getSession()
  if (error) {
    throw createError({ statusText: error.message })
  }

  // @ts-expect-error we need to delete user from the session object here to suppress the warning coming from GoTrueClient
  delete session?.user
  return session
}
