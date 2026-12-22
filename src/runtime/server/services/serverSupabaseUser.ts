import type { JwtPayload } from '@supabase/supabase-js'
import { createAuthError, type ServerEvent } from '#supabase/server-adapter'
import { serverSupabaseClient } from '../services/serverSupabaseClient'

export const serverSupabaseUser = async (event: ServerEvent): Promise<JwtPayload | null> => {
  const client = await serverSupabaseClient(event)

  const { data, error } = await client.auth.getClaims()
  if (error) {
    throw createAuthError(error.message)
  }

  return data?.claims ?? null
}
