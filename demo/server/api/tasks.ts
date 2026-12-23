import { createError, defineEventHandler } from 'nuxt/server'
import { serverSupabaseUser, serverSupabaseClient } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  const client = await serverSupabaseClient(event)

  const { data, error } = await client.from('tasks').select('id, title, completed').eq('user', user!.sub).order('created_at')
  if (error) {
    throw createError({ statusMessage: error.message })
  }

  return data
})
