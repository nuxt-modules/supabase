export default defineNuxtConfig({
  modules: ['../../../src/module'],

  routeRules: {
    '/isr/**': { isr: 60 },
    '/isr/disabled': { isr: false },
    '/api/isr': { isr: 60 },
    '/swr/**': { swr: 60 },
    '/cache/**': { cache: { maxAge: 60 } },
    '/cache-vary': { cache: { maxAge: 60, varies: ['cookie'] } },
  },

  compatibilityDate: '2025-07-15',

  // The preset with native `isr` support, its output runs in the test
  nitro: { preset: 'netlify' },

  supabase: {
    url: 'https://example.supabase.co',
    key: 'public-key',
    redirect: false,
    types: false,
  },
})
