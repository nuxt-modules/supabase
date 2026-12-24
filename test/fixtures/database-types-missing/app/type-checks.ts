// Only type-checked, never executed
export async function appTypeChecks() {
  const client = useSupabaseClient()
  const { data } = await client.from('todos').select('id, title').single()
  await client.from('todos').insert({ title: 'title' })
  await client.from('todos').update({ title: 'title' }).eq('id', 1)
  await client.rpc('complete_todo', { id: 1 })

  return data?.title
}
