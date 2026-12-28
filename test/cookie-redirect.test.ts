import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSupabaseCookieRedirect } from '../src/runtime/composables/useSupabaseCookieRedirect'

let supabase: Record<string, unknown>
const cookie = vi.hoisted(() => ({ value: null as unknown }))
const useCookie = vi.hoisted(() => vi.fn(() => cookie))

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

  it.each(['/', '/dashboard', '/a//b?next=//c#d'])('plucks the path %s once', (path) => {
    cookie.value = path
    const { pluck } = useSupabaseCookieRedirect()

    expect(pluck()).toBe(path)
    expect(pluck()).toBeNull()
  })

  // Browsers read `\` as `/` and ignore tabs and line breaks in a URL
  it.each(['//example.com/x', '/\\example.com', '/\t/example.com', '/\n\\example.com', 'https://example.com', 'javascript:alert(1)', '', { path: '/' }])('does not pluck %j', (value) => {
    cookie.value = value

    expect(useSupabaseCookieRedirect().pluck()).toBeNull()
    expect(cookie.value).toBeNull()
  })
})
