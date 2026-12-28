import type { CookieRef } from 'nuxt/app'
import { defaultCookiePrefix } from '../utils/cookie-prefix'
import { isLocalPath } from '../utils/redirect-path'
import { useRuntimeConfig, useCookie } from '#imports'

export interface UseSupabaseCookieRedirectReturn {
  /**
   * The reactive value of the redirect path cookie.
   * Can be both read and written to.
   */
  path: CookieRef<string | null>
  /**
   * Get the current redirect path cookie value, then clear it.
   * Returns `null` if the value is no path of the app, it has to start with a single `/`.
   */
  pluck: () => string | null
}

export const useSupabaseCookieRedirect = (): UseSupabaseCookieRedirectReturn => {
  const config = useRuntimeConfig().public.supabase

  // Use cookiePrefix if saveRedirectToCookie is true, otherwise fallback to the deprecated cookieName.
  // The module can only set the default cookiePrefix if the URL is known at build time.
  const prefix = config.redirectOptions.saveRedirectToCookie
    ? config.cookiePrefix || defaultCookiePrefix(config.url)
    : config.cookieName

  const cookie: CookieRef<string | null> = useCookie(
    `${prefix}-redirect-path`,
    {
      ...config.cookieOptions,
      readonly: false,
    },
  )

  return {
    path: cookie,
    pluck: () => {
      const value = cookie.value
      cookie.value = null
      return isLocalPath(value) ? value : null
    },
  }
}
