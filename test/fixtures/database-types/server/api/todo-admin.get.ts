import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const supabase = serverSupabaseServiceRole(event)
  const { data, error } = await supabase.from('todos').select('id, done').single()
  if (error) {
    throw createError({ statusCode: 500, statusMessage: error.message })
  }
  return data
})
