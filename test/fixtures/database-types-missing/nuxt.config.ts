export default defineNuxtConfig({
  modules: ['../../../src/module'],

  compatibilityDate: '2025-07-15',

  // There is no `~/types/database.types.ts`, like in a new project
  supabase: {
    url: 'https://example.supabase.co',
    key: 'public-key',
    redirect: false,
  },
})
