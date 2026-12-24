import type { H3Event } from 'h3'
import type { NitroApp } from 'nitropack'
import { removeAuthCookies } from '../utils/auth-cookies'
import { getRouteRules } from '#imports'

// The middleware of the app runs before the one of the module. If it throws, Nuxt forwards the cookies to the error page.
export default (nitroApp: NitroApp) => {
  nitroApp.hooks.hook('request', (event) => {
    // Nitro caches the rules on the event, a later hook may still change its path
    const { isr } = getRouteRules({ path: event.path, context: {} } as H3Event) as { isr?: unknown }
    if (isr) {
      removeAuthCookies(event)
    }
  })
}
