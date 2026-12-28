import { serverSupabaseMfa, serverSupabaseSession, serverSupabaseUser } from '#supabase/server'

export default defineCachedEventHandler(async event => ({
  user: (await serverSupabaseUser(event)) ?? 'signed out',
  session: await serverSupabaseSession(event),
  level: (await serverSupabaseMfa(event)).currentLevel,
}), { maxAge: 60, getKey: event => event.path })
