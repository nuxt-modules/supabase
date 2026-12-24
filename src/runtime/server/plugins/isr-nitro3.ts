// @ts-expect-error only installed with Nitro v3
import { getRouteRules } from 'nitro/app'
import type { ServerEvent } from '#supabase/server-adapter'
import { removeAuthCookies } from '../utils/auth-cookies'

interface NitroApp {
  hooks?: { hook: (name: 'request', callback: (event: ServerEvent & { url: URL }) => void) => void }
}

// The middleware of the app runs before the one of the module. If it throws, Nuxt forwards the cookies to the error page.
export default (nitroApp: NitroApp) => {
  nitroApp.hooks?.hook('request', (event) => {
    if (getRouteRules(event.req.method, event.url.pathname).routeRules?.isr) {
      removeAuthCookies(event)
    }
  })
}
