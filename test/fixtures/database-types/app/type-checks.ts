import { assertType, type Equal } from '../type-assertions'

// Only type-checked, never executed
export async function appTypeChecks() {
  // API routes returning query results keep the database types on the client (#535)
  const todo = await $fetch('/api/todo')
  assertType<Equal<typeof todo, { id: number, title: string }>>()
  // @ts-expect-error - `todo` keeps the database types
  assertType<typeof todo.unknownColumn>()

  const adminTodo = await $fetch('/api/todo-admin')
  assertType<Equal<typeof adminTodo, { id: number, done: boolean }>>()
  // @ts-expect-error - `adminTodo` keeps the database types
  assertType<typeof adminTodo.unknownColumn>()

  const { data } = await useFetch('/api/todo')
  assertType<Equal<typeof data.value, { id: number, title: string } | undefined>>()
  // @ts-expect-error - `data` keeps the database types
  assertType<typeof data.value.unknownColumn>()

  const client = useSupabaseClient()
  const { data: todos } = await client.from('todos').select('id, done')
  assertType<Equal<typeof todos, { id: number, done: boolean }[] | null>>()
  // @ts-expect-error - `todos` keeps the database types
  assertType<typeof todos.unknownColumn>()

  return { todo, adminTodo, data, todos }
}
