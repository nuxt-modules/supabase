import type { JwtPayload } from '@supabase/supabase-js'
import { createError, type RequestEvent } from 'nuxt/server'
import { serverSupabaseClient } from './serverSupabaseClient'

export const serverSupabaseUser = async (event: RequestEvent): Promise<JwtPayload | null> => {
  const client = await serverSupabaseClient(event)

  const { data, error } = await client.auth.getClaims()
  if (error) {
    throw createError({ statusText: error.message })
  }

  return data?.claims ?? null
}
