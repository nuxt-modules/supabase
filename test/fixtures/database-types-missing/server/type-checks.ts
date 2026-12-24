import type { H3Event } from 'h3'
import { serverSupabaseClient, serverSupabaseServiceRole } from '#supabase/server'

// Only type-checked, never executed
export async function serverTypeChecks(event: H3Event) {
  const client = await serverSupabaseClient(event)
  const { data } = await client.from('todos').select('id, title').single()
  await client.from('todos').insert({ title: 'title' })
  await client.from('todos').update({ title: 'title' }).eq('id', 1)
  await client.rpc('complete_todo', { id: 1 })

  await serverSupabaseServiceRole(event).from('todos').insert({ title: 'title' })

  return data?.title
}
