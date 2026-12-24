import { AuthApiError, AuthInvalidJwtError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as nitro2 from '../src/runtime/server/adapters/nitro2'
import * as nuxt from '../src/runtime/server/adapters/nuxt'
import { serverSupabaseSession, serverSupabaseUser } from '../src/runtime/server/services'

vi.mock('#imports', () => ({
  useRuntimeConfig: () => ({ public: { supabase: {
    url: 'https://example.supabase.co',
    key: 'publishable-key',
    cookiePrefix: 'sb-example-auth-token',
    cookieOptions: {},
    clientOptions: {},
    timezone: '',
  } } }),
}))

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

describe('auth errors of the server services', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe.each([['nitro2', nitro2], ['nuxt', nuxt]])('%s adapter', (_name, { createAuthError }) => {
    it.each([
      ['a refresh token that is not valid anymore', new AuthApiError('Refresh Token Not Found', 400, 'refresh_token_not_found'), 400],
      ['a revoked session', new AuthApiError('Session not found', 403, 'session_not_found'), 403],
      ['an invalid token', new AuthInvalidJwtError('Invalid JWT signature'), 400],
      ['an unreachable Auth server', new AuthRetryableFetchError('fetch failed', 0), 500],
      ['an Auth server error', new AuthRetryableFetchError('Bad gateway', 502), 500],
      ['an error without a status', new AuthApiError('Unknown', undefined as never, undefined), 500],
    ])('handles %s', (_case, error, status) => {
      const created = createAuthError(error) as { status?: number, statusCode?: number, message: string }

      expect(created.status ?? created.statusCode).toBe(status)
      expect(created.message).toBe(error.message)
    })
  })

  it.each([
    ['serverSupabaseUser', serverSupabaseUser],
    ['serverSupabaseSession', serverSupabaseSession],
  ])('`%s` responds with the status of Supabase Auth when the session ended', async (_name, service) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token: Refresh Token Not Found' }, { status: 400 }))
    const session = { access_token: 'old-token', refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 1, user: { id: 'u1' } }
    const event = {
      context: {},
      node: {
        req: { headers: { cookie: `sb-example-auth-token=base64-${encode(session)}` } },
        res: { headersSent: true },
      },
    }

    await expect(service(event as never)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Invalid Refresh Token: Refresh Token Not Found',
    })
  })
})
