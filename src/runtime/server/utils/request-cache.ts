import type { MfaState } from '../../../types'
import { getRequest, type ServerEvent } from '#supabase/server-adapter'

interface RequestCache {
  client?: unknown
  mfa?: Promise<MfaState>
  mfaVerified?: Promise<MfaState>
}

// Nitro renders `swr` and `cache` routes with a second request without cookies, but both share `event.context`.
// So everything that depends on the session is kept per request. The map itself is part of the context, because
// Nuxt and Nitro bundle this file separately.
export function useRequestCache(event: ServerEvent): RequestCache {
  const caches = (event.context._supabase ??= new WeakMap()) as WeakMap<object, RequestCache>
  const request = getRequest(event)
  let cache = caches.get(request)
  if (!cache) {
    cache = {}
    caches.set(request, cache)
  }
  return cache
}
