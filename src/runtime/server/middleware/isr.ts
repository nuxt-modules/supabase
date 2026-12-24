import { defineEventHandler, getRuntimeConfig, isIsrRoute, removeCookies } from '#supabase/server-adapter'
import { defaultCookiePrefix } from '../../utils/cookie-prefix'

// Nuxt forwards the request cookies to the API routes a page fetches, and those may have no `isr` rule.
export default defineEventHandler((event) => {
  if (isIsrRoute(event)) {
    const { cookiePrefix, url } = getRuntimeConfig(event).public.supabase
    removeCookies(event, cookiePrefix || defaultCookiePrefix(url))
  }
})
