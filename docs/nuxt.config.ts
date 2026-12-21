export default defineNuxtConfig({
  extends: ['docus'],
  modules: ['@vercel/analytics/nuxt', '@vercel/speed-insights/nuxt'],
  site: {
    name: 'Nuxt Supabase',
  },
})
