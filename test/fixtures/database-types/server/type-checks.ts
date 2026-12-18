import type { H3Event } from 'h3'
import { assertType, type Equal } from '../type-assertions'
import { serverSupabaseClient, serverSupabaseServiceRole } from '#supabase/server'

// Only type-checked, never executed
export async function serverTypeChecks(event: H3Event) {
  const client = await serverSupabaseClient(event)
  const { data: todos } = await client.from('todos').select('id, title')
  assertType<Equal<typeof todos, { id: number, title: string }[] | null>>()
  // @ts-expect-error - `todos` keeps the database types
  assertType<typeof todos.unknownColumn>()

  const serviceRole = serverSupabaseServiceRole(event)
  const { data: done } = await serviceRole.from('todos').select('done')
  assertType<Equal<typeof done, { done: boolean }[] | null>>()
  // @ts-expect-error - `done` keeps the database types
  assertType<typeof done.unknownColumn>()

  return { todos, done }
}
