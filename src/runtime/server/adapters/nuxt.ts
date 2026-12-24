// Server helpers adapter for `nuxt/server` (Nitro v3 and other server builders)
import { serializeCookieHeader, type CookieOptions } from '@supabase/ssr'
import type { AuthError } from '@supabase/supabase-js'
import { authErrorStatus } from '../../utils/auth-error'
import { createError, useRuntimeConfig, type RequestEvent } from 'nuxt/server'

export type ServerEvent = RequestEvent

// Takes the event to match the nitro2 adapter, which the shared services call it with
export const getRuntimeConfig = (_event: ServerEvent) => useRuntimeConfig()

export const createAuthError = (error: AuthError) => createError({ status: authErrorStatus(error), statusText: error.message })

export const getCookieHeader = (event: ServerEvent) => event.req.headers.get('cookie') ?? undefined

export function setCookies(
  event: ServerEvent,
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
