<script setup lang="ts">
const user = useSupabaseUser()

watch(user, () => {
  if (user.value) navigateTo('/')
}, { immediate: true })
</script>

<template>
  <div class="flex flex-col items-center gap-3 py-10 text-center">
    <UIcon
      name="i-lucide-loader-circle"
      class="size-6 text-primary animate-spin"
    />
    <p class="text-sm text-muted">
      Signing you in…
    </p>
  </div>
</template>
