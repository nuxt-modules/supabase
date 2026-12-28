// Server helpers adapter for Nitro v2 and h3 v1
import { createError, getHeader, setCookie, setHeader, type H3Event } from 'h3'
import type { AuthError } from '@supabase/supabase-js'
import { authErrorStatus } from '../../utils/auth-error'
import { withoutCookies } from '../../utils/cookie-prefix'
import type { CookieOptions } from '#app'
import { useRuntimeConfig } from '#imports'

export { defineEventHandler } from 'h3'

export type ServerEvent = H3Event

export const getRuntimeConfig = (event: ServerEvent) => useRuntimeConfig(event)

export const createAuthError = (error: AuthError) => createError({ statusCode: authErrorStatus(error), statusMessage: error.message })

// Nitro v2 renders `swr` and `cache` routes with a second event
export const getRequest = (event: ServerEvent): object => event.node.req

// The CDN serves the response of an `isr` route to every visitor, so it must not depend on the session of one of them.
// Nitro removes the cookies for `swr` and `cache` itself, but not for `isr`.
export const isIsrRoute = (event: ServerEvent) => !!event.context._nitro?.routeRules?.isr

export const getCookieHeader = (event: ServerEvent) => isIsrRoute(event) ? undefined : getHeader(event, 'Cookie')

export function removeCookies(event: ServerEvent, prefix: string) {
  const header = withoutCookies(event.node.req.headers.cookie ?? '', prefix)
  event.node.req.headers.cookie = header
  // h3 caches `event.headers`, an earlier middleware may have read it
  event.headers.set('cookie', header)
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

  const response = event.node.res
  const headersWritable = () =>
    !response.headersSent && !response.writableEnded

  if (!headersWritable()) {
    return
  }

  for (const { name, value, options } of cookies) {
    if (!headersWritable()) {
      break
    }
    setCookie(event, name, value, options)
  }

  // Apply cache control headers to prevent CDN caching of auth responses
  for (const [key, value] of Object.entries(headers)) {
    if (!headersWritable()) {
      break
    }
    setHeader(event, key, value)
  }
}
