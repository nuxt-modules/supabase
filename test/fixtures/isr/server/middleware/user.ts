import { serverSupabaseMfa, serverSupabaseUser } from '#supabase/server'

// Many apps resolve the user once per request. Nitro renders `swr` and `cache` routes with the same `event.context`.
export default defineEventHandler(async (event) => {
  event.context.user = await serverSupabaseUser(event).catch(() => null)
  event.context.mfa = await serverSupabaseMfa(event).catch(() => null)
})
