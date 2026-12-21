<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from '@nuxt/ui'

const client = useSupabaseClient()
const user = useSupabaseUser()
const { enabled: soundEnabled, play } = useSupabaseSounds()

const navItems: NavigationMenuItem[] = [
  { label: 'Table editor', icon: 'i-lucide-table-2', to: '/' },
  { label: 'Server route', icon: 'i-lucide-server', to: '/server' },
]

const accountItems = computed<DropdownMenuItem[][]>(() => [
  [{ label: user.value?.email, type: 'label' }],
  [{
    label: 'Sign out',
    icon: 'i-lucide-log-out',
    onSelect: async () => {
      await client.auth.signOut()
      await navigateTo('/login')
    },
  }],
])

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  play('complete')
}

useHead({
  htmlAttrs: { lang: 'en' },
  link: [{ rel: 'icon', href: '/favicon.ico' }],
})

const title = 'Nuxt x Supabase'
const description = 'A todo list built with Nuxt, Nuxt UI and Supabase: auth, Postgres queries from the browser and from a server route.'

useSeoMeta({
  title,
  ogTitle: title,
  description,
  ogDescription: description,
})
</script>

<template>
  <UApp :toaster="{ position: 'bottom-center' }">
    <UContainer class="min-h-dvh flex flex-col justify-center py-8 sm:py-14">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
            <NuxtLink
              to="/"
              class="flex items-center gap-2.5 min-w-0"
            >
              <SupabaseLogo class="size-5 shrink-0" />
              <span class="font-medium text-highlighted">Supabase</span>
              <span class="text-dimmed">/</span>
              <span class="font-mono text-sm text-muted truncate">nuxt-todos</span>
            </NuxtLink>

            <div class="flex items-center gap-1">
              <UColorModeButton
                color="neutral"
                variant="ghost"
                size="sm"
              />
              <UDropdownMenu
                v-if="user"
                :items="accountItems"
                :content="{ align: 'end' }"
              >
                <UButton
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  square
                  :avatar="{ src: user.user_metadata?.avatar_url, alt: user.email, size: 'xs' }"
                  aria-label="Account"
                />
              </UDropdownMenu>
            </div>
          </div>

          <UNavigationMenu
            v-if="user"
            :items="navItems"
            highlight
            highlight-color="neutral"
            color="neutral"
            class="border-t border-default px-2.5 sm:px-3.5"
          />
        </template>

        <NuxtPage />
      </UCard>

      <footer class="flex items-center justify-between gap-4 mt-4 px-1">
        <p class="font-mono text-xs text-muted">
          Nuxt · Nuxt UI · Supabase
        </p>

        <div class="flex items-center gap-1">
          <UButton
            color="neutral"
            variant="ghost"
            size="xs"
            square
            :icon="soundEnabled ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
            :aria-pressed="soundEnabled"
            :aria-label="soundEnabled ? 'Mute sounds' : 'Unmute sounds'"
            @click="toggleSound"
          />
          <UButton
            to="https://github.com/nuxt-modules/supabase/tree/main/demo"
            target="_blank"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            icon="i-simple-icons-github"
            aria-label="Source on GitHub"
          />
          <UButton
            to="https://supabase.com/docs"
            target="_blank"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            icon="i-simple-icons-supabase"
            aria-label="Supabase docs"
          />
        </div>
      </footer>
    </UContainer>
  </UApp>
</template>
