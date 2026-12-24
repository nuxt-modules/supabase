import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSupabaseCookieRedirect } from '../src/runtime/composables/useSupabaseCookieRedirect'

let supabase: Record<string, unknown>
const useCookie = vi.hoisted(() => vi.fn(() => ({ value: null })))

vi.mock('#imports', () => ({ useCookie, useRuntimeConfig: () => ({ public: { supabase } }) }))

describe('useSupabaseCookieRedirect', () => {
  const cookieName = (config: Record<string, unknown>) => {
    supabase = { url: 'https://example.supabase.co', cookieName: 'sb', redirectOptions: { saveRedirectToCookie: true }, ...config }
    useSupabaseCookieRedirect()
    return (useCookie.mock.calls as unknown as [string][])[0]![0]
  }

  beforeEach(() => {
    useCookie.mockClear()
  })

  it('uses the `cookiePrefix`', () => {
    expect(cookieName({ cookiePrefix: 'custom' })).toBe('custom-redirect-path')
  })

  // The module can't set the default `cookiePrefix` when `NUXT_PUBLIC_SUPABASE_URL` is only set at runtime
  it.each([undefined, ''])('uses the default prefix when `cookiePrefix` is %j', (cookiePrefix) => {
    expect(cookieName({ cookiePrefix })).toBe('sb-example-auth-token-redirect-path')
  })

  it('uses the deprecated `cookieName` without `saveRedirectToCookie`', () => {
    expect(cookieName({ redirectOptions: { saveRedirectToCookie: false } })).toBe('sb-redirect-path')
  })
})
