import { getRuntimeConfig, removeCookies, type ServerEvent } from '#supabase/server-adapter'
import { defaultCookiePrefix } from '../../utils/cookie-prefix'

export function removeAuthCookies(event: ServerEvent) {
  const { cookiePrefix, url } = getRuntimeConfig(event).public.supabase
  removeCookies(event, cookiePrefix || defaultCookiePrefix(url))
}
