// The default storage key of the supabase-js client.
// Source: https://github.com/supabase/supabase-js/blob/3316f2426d7c2e5babaab7ddc17c30bfa189f500/src/SupabaseClient.ts#L86
export const defaultCookiePrefix = (url: string) => `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

export const withoutCookies = (header: string, prefix: string) =>
  header.split(';').filter(cookie => !cookie.trim().startsWith(prefix)).join(';').trim()
