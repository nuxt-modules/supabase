import { defineEventHandler, isIsrRoute } from '#supabase/server-adapter'
import { removeAuthCookies } from '../utils/auth-cookies'

// Nuxt forwards the request cookies to the API routes a page fetches, and those may have no `isr` rule.
export default defineEventHandler((event) => {
  if (isIsrRoute(event)) {
    removeAuthCookies(event)
  }
})
