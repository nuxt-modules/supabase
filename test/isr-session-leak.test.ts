import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as nitro2 from '../src/runtime/server/adapters/nitro2'
import * as nuxt from '../src/runtime/server/adapters/nuxt'

vi.mock('#imports', () => ({ useRuntimeConfig: () => ({}) }))

const cookies = [{ name: 'sb-example-auth-token', value: 'session', options: {} }]

// A CDN serves the response of an `isr` route to every visitor, so nothing of a session may end up in it
describe('session on cached routes', () => {
  // The build shows that the route rules are really found on the event, they are a detail of Nitro
  describe('built app', () => {
    const cwd = fileURLToPath(new URL('./fixtures/isr', import.meta.url))
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const now = Math.floor(Date.now() / 1000)
    const user = { id: 'u1', aud: 'authenticated', email: 'alice@example.com' }
    const createSession = (name: string, expiresAt: number) => ({
      access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'u1', email: user.email, exp: expiresAt, name })}.${encode({ name })}`,
      refresh_token: `refresh-${name}`,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: expiresAt,
      user,
    })
    const refreshed = createSession('refreshed', now + 3600)
    let handler: (request: Request, context: object) => Promise<Response>

    beforeAll(async () => {
      const { status, stdout, stderr } = spawnSync('pnpm', ['exec', 'nuxi', 'build'], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, NODE_ENV: 'production', NITRO_PRESET: 'netlify' },
        shell: process.platform === 'win32',
      })
      expect(status, `${stdout}${stderr}`).toBe(0)

      vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) =>
        Response.json(String(input instanceof Request ? input.url : input).includes('/token') ? refreshed : user)))
      const entry = new URL('./fixtures/isr/.netlify/functions-internal/server/main.mjs', import.meta.url).href
      handler = (await import(/* @vite-ignore */ entry)).default
    }, 120_000)

    afterAll(() => {
      vi.unstubAllGlobals()
    })

    const open = async (path: string, expiresAt = now + 3600) => {
      const cookie = `sb-example-auth-token=base64-${encode(createSession('cookie', expiresAt))}`
      const response = await handler(new Request(`http://localhost${path}`, { headers: { cookie } }), {})
      return { response, body: await response.text() }
    }

    it.each([
      ['a page', '/isr/page', undefined],
      ['a page with an expired token', '/isr/page', 1],
      ['a page that fetches an API route without `isr`', '/isr/fetch', undefined],
      ['an API route', '/api/isr', undefined],
      ['an API route with an expired token', '/api/isr', 1],
    ])('is not part of the response of %s', async (_name, path, expiresAt) => {
      const { response, body } = await open(path, expiresAt)

      expect(response.status).toBe(200)
      expect(response.headers.get('netlify-cdn-cache-control')).toContain('public')
      expect(body).toContain('signed out')
      if (path.startsWith('/isr/')) expect(body).toContain('supabaseIsr')
      expect(body).not.toMatch(/alice@example\.com|refresh-|eyJ/)
      expect(response.headers.getSetCookie()).toEqual([])
    })

    // Nitro renders these routes without cookies, but with the `event.context` the middleware of the app has used before
    it.each([
      ['a `swr` page', '/swr/page', undefined],
      ['a `swr` page with an expired token', '/swr/expired', 1],
      ['a `swr` page that fetches an API route', '/swr/fetch', undefined],
      ['a `cache` page', '/cache/page', undefined],
      ['a cached API route', '/api/cached', undefined],
      ['a cached API route with an expired token', '/api/cached?expired', 1],
    ])('is not cached with %s', async (_name, path, expiresAt) => {
      const signedIn = await open(path, expiresAt)
      const visitor = await (await handler(new Request(`http://localhost${path}`), {})).text()

      for (const body of [signedIn.body, visitor]) {
        expect(body).toContain('signed out')
        expect(body).not.toMatch(/alice@example\.com|refresh-|eyJ|aal/)
      }
    })

    it('is refreshed only once when a middleware and an API route read it', async () => {
      vi.mocked(fetch).mockClear()
      const { body } = await open('/api/me', 1)

      expect(body).toBe('alice@example.com')
      expect(vi.mocked(fetch).mock.calls.filter(([input]) => String(input).includes('/token'))).toHaveLength(1)
    })

    it('is not part of the error page when a middleware of the app throws', async () => {
      const { response, body } = await open('/isr/unknown-tenant')

      expect(response.status).toBe(404)
      expect(response.headers.get('netlify-cdn-cache-control')).toContain('public')
      expect(body).toContain('Unknown tenant')
      expect(body).not.toMatch(/alice@example\.com|refresh-|eyJ/)
    })

    it('still renders the error page of a normal page with the session', async () => {
      const { response, body } = await open('/unknown-tenant')

      expect(response.status).toBe(404)
      expect(body).toContain('refresh-cookie')
    })

    it.each([
      ['a normal page', '/page'],
      ['a page that opts out with `isr: false`', '/isr/disabled'],
      ['a page cached per cookie', '/cache-vary'],
    ])('is still rendered on %s', async (_name, path) => {
      const { response, body } = await open(path)

      expect(response.headers.get('netlify-cdn-cache-control')).toBeNull()
      expect(body).not.toContain('supabaseIsr')
      expect(body).toContain('alice@example.com')
      expect(body).toContain('refresh-cookie')
    })

    it('is still forwarded to an API route fetched by a normal page', async () => {
      const { body } = await open('/page/fetch')

      expect(body).toContain('<p>alice@example.com</p>')
    })

    it('still writes a refreshed session on a normal page', async () => {
      const { response } = await open('/page', 1)

      expect(response.headers.getSetCookie().join()).toContain('sb-example-auth-token=base64-')
    })
  })

  // Every Nitro version keeps the route rules in a different place
  describe('adapters', () => {
    let headers: Headers

    beforeEach(() => {
      headers = new Headers()
    })

    const nitro2Event = (routeRules?: object, cookie = 'a=1') => ({
      context: { _nitro: { routeRules } },
      headers: new Headers({ cookie }),
      node: {
        req: { headers: { cookie } },
        res: {
          getHeader: (name: string) => headers.get(name) ?? undefined,
          removeHeader: (name: string) => headers.delete(name),
          appendHeader: (name: string, value: string) => headers.append(name, value),
          setHeader: (name: string, value: string) => headers.set(name, value),
        },
      },
    })
    const nuxtEvent = (routeRules?: object, cookie = 'a=1') => ({
      context: { routeRules },
      req: new Request('http://localhost', { headers: { cookie } }),
      res: { headers },
    })

    describe.each([['nitro2', nitro2, nitro2Event], ['nuxt', nuxt, nuxtEvent]] as const)('%s', (_name, adapter, createEvent) => {
      it.each([{ isr: true }, { isr: 60 }, { isr: { expiration: 60 } }])('ignores cookies with %j', (routeRules) => {
        const event = createEvent(routeRules) as never

        expect(adapter.getCookieHeader(event)).toBeUndefined()
        adapter.setCookies(event, cookies)
        expect(headers.get('set-cookie')).toBeNull()
      })

      it('removes only the Supabase cookies from the request', () => {
        const event = createEvent({}, 'theme=dark; sb-example-auth-token.0=a; sb-example-auth-token-code-verifier=b; locale=fr') as never
        adapter.removeCookies(event, 'sb-example-auth-token')

        expect(adapter.getCookieHeader(event)).toBe('theme=dark; locale=fr')
      })

      it.each([undefined, {}, { isr: false }, { cache: { varies: ['cookie'] } }])('keeps cookies with %j', (routeRules) => {
        const event = createEvent(routeRules) as never

        expect(adapter.getCookieHeader(event)).toBe('a=1')
        adapter.setCookies(event, cookies)
        expect(headers.get('set-cookie')).toContain('sb-example-auth-token=session')
      })
    })
  })
})
