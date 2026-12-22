import { serializeCookieHeader, type CookieOptions } from '@supabase/ssr'
import type { RequestEvent } from 'nuxt/server'

export const getCookieHeader = (event: RequestEvent) => event.req.headers.get('cookie') ?? undefined

export function setCookies(
  event: RequestEvent,
  cookies: {
    name: string
    value: string
    options: CookieOptions
  }[],
  headers: Record<string, string> = {},
) {
  const responseHeaders = event.res.headers

  for (const { name, value, options } of cookies) {
    // Replace a cookie set earlier in the request, like h3's `setCookie`
    const others = responseHeaders.getSetCookie().filter(cookie => !cookie.startsWith(`${name}=`))
    responseHeaders.delete('set-cookie')
    for (const cookie of others) {
      responseHeaders.append('set-cookie', cookie)
    }
    responseHeaders.append('set-cookie', serializeCookieHeader(name, value, options))
  }

  // Apply cache control headers to prevent CDN caching of auth responses
  for (const [key, value] of Object.entries(headers)) {
    responseHeaders.set(key, value)
  }
}
