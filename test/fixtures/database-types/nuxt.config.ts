export default defineNuxtConfig({
  modules: ['../../../src/module'],

  compatibilityDate: '2025-07-15',

  // Database types are read from the default path `~/types/database.types.ts`
  supabase: {
    url: 'https://example.supabase.co',
    key: 'public-key',
    redirect: false,
  },
})
