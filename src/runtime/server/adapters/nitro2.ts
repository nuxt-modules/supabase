// Server helpers adapter for Nitro v2 and h3 v1
import { createError, getHeader, setCookie, setHeader, type H3Event } from 'h3'
import type { AuthError } from '@supabase/supabase-js'
import { authErrorStatus } from '../../utils/auth-error'
import type { CookieOptions } from '#app'
import { useRuntimeConfig } from '#imports'

export type ServerEvent = H3Event

export const getRuntimeConfig = (event: ServerEvent) => useRuntimeConfig(event)

export const createAuthError = (error: AuthError) => createError({ statusCode: authErrorStatus(error), statusMessage: error.message })

export const getCookieHeader = (event: ServerEvent) => getHeader(event, 'Cookie')

export function setCookies(
  event: ServerEvent,
  cookies: {
    name: string
    value: string
    options: CookieOptions
  }[],
  headers: Record<string, string> = {},
) {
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
