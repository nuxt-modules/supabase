import { afterEach, describe, expect, it, vi } from 'vitest'
import { serverSupabaseClient, serverSupabaseServiceRole } from '../src/runtime/server/services'

let clientOptions: Record<string, unknown> = {}

vi.mock('#imports', () => ({
  useRuntimeConfig: () => ({
    supabase: { secretKey: 'secret-key' },
    public: { supabase: {
      url: 'https://example.supabase.co',
      key: 'publishable-key',
      cookiePrefix: 'sb-example-auth-token',
      cookieOptions: {},
      clientOptions,
      timezone: '',
    } },
  }),
}))

const createEvent = () => ({ context: {}, node: { req: { headers: {} } } }) as never

describe('clientOptions of the server clients', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const requestHeaders = async (options: Record<string, unknown>) => {
    clientOptions = options
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json([]))

    await (await serverSupabaseClient(createEvent())).from('items' as never).select()
    await serverSupabaseServiceRole(createEvent()).from('items' as never).select()

    const [client, serviceRole] = fetch.mock.calls.map(([, init]) => new Headers(init?.headers))
    return { client: client!, serviceRole: serviceRole! }
  }

  it('uses `db.schema` for both clients', async () => {
    const { client, serviceRole } = await requestHeaders({ db: { schema: 'app' } })

    expect(client.get('accept-profile')).toBe('app')
    expect(serviceRole.get('accept-profile')).toBe('app')
  })

  it('stays on the `public` schema without `db` options', async () => {
    const { client, serviceRole } = await requestHeaders({})

    expect(client.get('accept-profile')).toBe('public')
    expect(serviceRole.get('accept-profile')).toBe('public')
  })

  it('does not pass custom headers to the service role client', async () => {
    const { client, serviceRole } = await requestHeaders({ global: { headers: { 'Authorization': 'Bearer custom', 'x-custom': '1' } } })

    expect(client.get('x-custom')).toBe('1')
    expect(serviceRole.get('x-custom')).toBeNull()
    expect(serviceRole.get('apikey')).toBe('secret-key')
    expect(serviceRole.get('authorization')).not.toBe('Bearer custom')
  })
})
