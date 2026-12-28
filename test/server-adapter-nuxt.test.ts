import { expect, it, vi } from 'vitest'
import { serverSupabaseClient, serverSupabaseMfa } from '../src/runtime/server/services'

vi.mock('#supabase/server-adapter', () => import('../src/runtime/server/adapters/nuxt'))
vi.mock('nuxt/server', async importOriginal => ({
  ...await importOriginal<typeof import('nuxt/server')>(),
  useRuntimeConfig: () => ({ public: { supabase: {
    url: 'http://127.0.0.1:54321',
    key: 'publishable-key',
    cookiePrefix: 'sb-127-auth-token',
    cookieOptions: {},
    clientOptions: {},
  } } }),
}))

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

it('refreshes the session from the request cookie and writes it to the response headers on `nuxt/server`', async () => {
  const expiresAt = Math.floor(Date.now() / 1000)
  const refreshed = { access_token: 'new-token', refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt + 3600, user: { id: 'u1' } }
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(refreshed))
  const session = { access_token: 'old-token', refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt - 60, user: { id: 'u1' } }
  const event = {
    req: new Request('http://localhost/api', { headers: { cookie: `sb-127-auth-token=base64-${encode(session)}` } }),
    res: { headers: new Headers() },
    context: {},
  }

  const client = await serverSupabaseClient(event as never)
  const { data } = await client.auth.getSession()

  expect(String(fetch.mock.calls[0]![0])).toContain('/auth/v1/token?grant_type=refresh_token')
  expect(data.session?.access_token).toBe('new-token')
  expect(event.res.headers.get('set-cookie')).toContain('sb-127-auth-token=base64-')
  expect(event.res.headers.get('cache-control')).toContain('no-store')
  expect(await serverSupabaseClient(event as never)).toBe(client)
  expect(await serverSupabaseMfa(event as never)).not.toMatchObject({ currentLevel: null })

  // Nitro v3 renders `swr` and `cache` routes with the same event, it only replaces the request with one without cookies
  event.req = new Request('http://localhost/api')
  const cached = await serverSupabaseClient(event as never)

  expect((await cached.auth.getSession()).data.session).toBeNull()
  expect(await serverSupabaseMfa(event as never)).toMatchObject({ currentLevel: null })
  fetch.mockRestore()
})
