// Server helpers adapter for `nuxt/server` (Nitro v3 and other server builders)
import { serializeCookieHeader, type CookieOptions } from '@supabase/ssr'
import type { AuthError } from '@supabase/supabase-js'
import { authErrorStatus } from '../../utils/auth-error'
import { withoutCookies } from '../../utils/cookie-prefix'
import { createError, useRuntimeConfig, type RequestEvent } from 'nuxt/server'

export { defineEventHandler } from 'nuxt/server'

export type ServerEvent = RequestEvent

// Takes the event to match the nitro2 adapter, which the shared services call it with
export const getRuntimeConfig = (_event: ServerEvent) => useRuntimeConfig()

export const createAuthError = (error: AuthError) => createError({ status: authErrorStatus(error), statusText: error.message })

// Nitro v3 renders `swr` and `cache` routes with the same event and replaces its request
export const getRequest = (event: ServerEvent): object => event.req

// The CDN serves the response of an `isr` route to every visitor, so it must not depend on the session of one of them.
// Nitro removes the cookies for `swr` and `cache` itself, but not for `isr`.
export const isIsrRoute = (event: ServerEvent) => !!(event.context?.routeRules as { isr?: unknown } | undefined)?.isr

export const getCookieHeader = (event: ServerEvent) => isIsrRoute(event) ? undefined : event.req.headers.get('cookie') ?? undefined

export function removeCookies(event: ServerEvent, prefix: string) {
  const headers = new Headers(event.req.headers)
  headers.set('cookie', withoutCookies(headers.get('cookie') ?? '', prefix))
  // Some runtimes make the headers of an incoming request immutable
  Object.defineProperty(event.req, 'headers', { value: headers, configurable: true })
}

export function setCookies(
  event: ServerEvent,
  cookies: {
    name: string
    value: string
    options: CookieOptions
  }[],
  headers: Record<string, string> = {},
) {
  if (isIsrRoute(event)) {
    return
  }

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
