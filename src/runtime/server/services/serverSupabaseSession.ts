import type { Session } from '@supabase/supabase-js'
import { createAuthError, type ServerEvent } from '#supabase/server-adapter'
import { serverSupabaseClient } from '../services/serverSupabaseClient'

export const serverSupabaseSession = async (event: ServerEvent): Promise<Omit<Session, 'user'> | null> => {
  const client = await serverSupabaseClient(event)

  const { data: { session }, error } = await client.auth.getSession()
  if (error) {
    throw createAuthError(error.message)
  }

  // @ts-expect-error we need to delete user from the session object here to suppress the warning coming from GoTrueClient
  delete session?.user
  return session
}
