import { useSupabaseSession } from '../composables/useSupabaseSession'
import type { Plugin } from '#app'
import { defineNuxtPlugin, useRuntimeConfig, navigateTo, useRouter, watch } from '#imports'

export default defineNuxtPlugin({
  name: 'supabase-sign-out',
  setup() {
    if (!useRuntimeConfig().public.supabase.redirectOptions.redirectOnSignOut) return

    const router = useRouter()
    watch(useSupabaseSession(), (session, previous) => {
      if (previous && !session) {
        const { path, query, hash } = router.currentRoute.value
        navigateTo({ path, query, hash, force: true })
      }
    })
  },
}) as Plugin
